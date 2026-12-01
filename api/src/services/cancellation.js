// Side effects of cancelling an order (called after the admin sets status 'cancelled').
//   1. Put the items back in stock (once: guarded by order.restockedAt in a transaction).
//   2. Refund online payments through Razorpay (once: guarded by payment.status).
// Both steps are idempotent, so calling this twice is harmless.
const Razorpay = require('razorpay');

const { db, FieldValue } = require('../lib/firebaseAdmin');

async function restock(orderRef) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    const o = snap.data();
    if (!o || o.status !== 'cancelled' || o.restockedAt) return false;
    for (const item of o.items || []) {
      tx.update(db.doc(`products/${item.productId}`), { stock: FieldValue.increment(item.qty) });
    }
    tx.update(orderRef, { restockedAt: FieldValue.serverTimestamp() });
    return true;
  });
}

async function refund(orderRef) {
  const o = (await orderRef.get()).data();
  const p = o?.payment || {};
  if (o?.status !== 'cancelled' || p.method !== 'razorpay' || p.status !== 'paid' || !p.razorpayPaymentId) return null;

  const rzp = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
  try {
    const r = await rzp.payments.refund(p.razorpayPaymentId, { amount: Math.round(o.total * 100), notes: { orderNumber: o.orderNumber } });
    await orderRef.update({ 'payment.status': 'refunded', 'payment.refundId': r.id, 'payment.refundedAt': FieldValue.serverTimestamp() });
    return `refunded (${r.id})`;
  } catch (err) {
    const msg = err?.error?.description || err.message;
    console.error('[cancel] refund failed', o.orderNumber, msg);
    return `refund failed: ${msg}`;
  }
}

async function handleCancellation(orderId) {
  const orderRef = db.doc(`orders/${orderId}`);
  const restocked = await restock(orderRef).catch((e) => {
    console.error('[cancel] restock failed', orderId, e.message);
    return false;
  });
  const refundResult = await refund(orderRef);
  return { restocked, refund: refundResult || 'not needed' };
}

module.exports = { handleCancellation };
