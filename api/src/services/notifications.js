// Customer notifications: FCM push, EmailJS email, TextBee SMS.
//
// Rules:
//   - Every channel is independent and fails gracefully: errors are logged and
//     swallowed, so a notification problem can NEVER break placing or updating
//     an order.
//   - Channels run in parallel with a timeout, and we await them before the
//     HTTP response (serverless functions may freeze right after responding).
//   - Missing credentials just skip that channel.
const { db, FieldValue, messaging } = require('../lib/firebaseAdmin');

const TIMEOUT_MS = 8000;

const STATUS_TEXT = {
  placed: { title: 'Order placed', line: 'We have received your order.' },
  confirmed: { title: 'Order confirmed', line: 'Your order is confirmed and being packed.' },
  shipped: { title: 'Order shipped', line: 'Your order is on the way.' },
  delivered: { title: 'Order delivered', line: 'Your order has been delivered. Enjoy pure water!' },
  cancelled: { title: 'Order cancelled', line: 'Your order has been cancelled.' },
};

const inr = (n) => `Rs. ${Math.round(n || 0).toLocaleString('en-IN')}`;

/** What happens to the customer's money after a cancel (used in push, email and SMS). */
function refundText(o) {
  const p = o.payment || {};
  if (p.method !== 'razorpay') return 'No payment was taken, so no refund is needed.';
  if (p.status === 'refunded') {
    return `A refund of ${inr(p.refundAmount ?? o.total)} has been issued to your original payment method (Refund ID ${p.refundId}). It usually reflects in 5-7 working days.`;
  }
  if (p.status === 'paid') return `Your refund of ${inr(o.total)} is being processed. Our team will confirm it shortly.`;
  return 'No payment was captured, so no refund is needed.';
}

const PAYMENT_LABEL = { paid: 'Paid', refunded: 'Refunded', failed: 'Failed' };

function withTimeout(promise, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out`)), TIMEOUT_MS)),
  ]);
}

// ---------------- channels ----------------

/** FCM push to every device the user has registered (users/{uid}.fcmTokens). */
async function sendPush(userId, title, body, data) {
  const userSnap = await db.doc(`users/${userId}`).get();
  const tokens = (userSnap.data()?.fcmTokens || []).filter(Boolean);
  if (!tokens.length) return 'skipped (no device tokens)';

  const res = await messaging.sendEachForMulticast({
    tokens,
    notification: { title, body },
    data, // values must be strings
    android: { priority: 'high', notification: { channelId: 'orders', color: '#0B74D1' } },
  });

  // Clean up tokens for uninstalled apps / logged-out devices.
  const dead = res.responses
    .map((r, i) => (!r.success && ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token', 'messaging/invalid-argument'].includes(r.error?.code) ? tokens[i] : null))
    .filter(Boolean);
  if (dead.length) await db.doc(`users/${userId}`).update({ fcmTokens: FieldValue.arrayRemove(...dead) });

  return `sent ${res.successCount}/${tokens.length}${dead.length ? `, removed ${dead.length} stale` : ''}`;
}

/** EmailJS REST API. Needs "Allow EmailJS API for non-browser applications" in the EmailJS dashboard. */
async function sendEmail(params) {
  const { EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, EMAILJS_PUBLIC_KEY, EMAILJS_PRIVATE_KEY } = process.env;
  if (!EMAILJS_SERVICE_ID || !EMAILJS_TEMPLATE_ID || !EMAILJS_PUBLIC_KEY) return 'skipped (EmailJS not configured)';
  if (!params.to_email) return 'skipped (no email)';

  const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: EMAILJS_SERVICE_ID,
      template_id: EMAILJS_TEMPLATE_ID,
      user_id: EMAILJS_PUBLIC_KEY,
      accessToken: EMAILJS_PRIVATE_KEY,
      template_params: params,
    }),
  });
  if (!res.ok) throw new Error(`EmailJS ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return 'sent';
}

/** TextBee: sends the SMS through your own Android phone running the TextBee app. */
async function sendSms(phone, message) {
  const { TEXTBEE_API_KEY, TEXTBEE_DEVICE_ID } = process.env;
  if (!TEXTBEE_API_KEY || !TEXTBEE_DEVICE_ID) return 'skipped (TextBee not configured)';
  const digits = String(phone || '').replace(/\D/g, '').slice(-10);
  if (digits.length !== 10) return 'skipped (no valid phone)';

  const res = await fetch(`https://api.textbee.dev/api/v1/gateway/devices/${TEXTBEE_DEVICE_ID}/send-sms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': TEXTBEE_API_KEY },
    body: JSON.stringify({ recipients: [`+91${digits}`], message }),
  });
  if (!res.ok) throw new Error(`TextBee ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return 'sent';
}

// ---------------- orchestration ----------------

async function notifyForOrder(orderId, status) {
  const snap = await db.doc(`orders/${orderId}`).get();
  if (!snap.exists) return { error: 'order not found' };
  const o = snap.data();
  const base = STATUS_TEXT[status] || { title: `Order ${status}`, line: `Your order is now ${status}.` };
  const text =
    status === 'cancelled'
      ? {
          title: base.title,
          line: `${o.cancelledBy === 'customer' ? 'Your order has been cancelled as requested.' : 'Your order has been cancelled by AquaPure.'} ${refundText(o)}`,
        }
      : base;
  const a = o.address || {};

  const title = `${text.title}: ${o.orderNumber}`;
  const body = status === 'cancelled' ? text.line : `${text.line} Total ${inr(o.total)}.`;

  const emailParams = {
    to_email: o.userEmail,
    customer_name: o.userName || 'Customer',
    order_id: o.orderNumber,
    items: (o.items || []).map((i) => `${i.qty} x ${i.name} (${inr(i.unitPrice)})`).join('\n'),
    total: inr(o.total),
    payment_status: PAYMENT_LABEL[o.payment?.status] || (o.payment?.method === 'cod' ? 'Cash on delivery' : 'Pending'),
    address: [a.line, a.city, a.state, a.pincode].filter(Boolean).join(', '),
    // Extra fields the template may use:
    subject: `AquaPure ${title}`,
    status: text.title,
    status_line: text.line,
    refund_status: status === 'cancelled' ? refundText(o) : '',
  };

  const sms = `AquaPure: ${text.title} ${o.orderNumber}. ${text.line}${status === 'cancelled' ? '' : ` Total ${inr(o.total)}.`}`;

  const channels = {
    push: withTimeout(sendPush(o.userId, title, body, { orderId, type: 'order', status }), 'push'),
    email: withTimeout(sendEmail(emailParams), 'email'),
    sms: withTimeout(sendSms(o.userPhone, sms), 'sms'),
  };

  const names = Object.keys(channels);
  const settled = await Promise.allSettled(Object.values(channels));
  const result = {};
  settled.forEach((s, i) => {
    result[names[i]] = s.status === 'fulfilled' ? s.value : `failed: ${s.reason?.message || s.reason}`;
  });
  console.log(`[notify] ${o.orderNumber} ${status}:`, JSON.stringify(result));
  return result;
}

const notifyOrderPlaced = (orderId) => notifyForOrder(orderId, 'placed').catch((e) => ({ error: e.message }));
const notifyOrderStatus = (orderId, status) => notifyForOrder(orderId, status).catch((e) => ({ error: e.message }));

module.exports = { notifyOrderPlaced, notifyOrderStatus };
