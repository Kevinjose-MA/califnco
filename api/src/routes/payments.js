// Razorpay payment flow.
//
// 1. POST /payments/create-order
//      app sends { items:[{productId, qty}], address }
//      -> we price the cart from Firestore (by role), create a Razorpay order for
//         that amount, and save a "paymentIntent" with the server-priced cart.
// 2. App opens Razorpay Checkout (WebView) with the razorpayOrderId.
// 3. POST /payments/verify
//      app sends { razorpay_order_id, razorpay_payment_id, razorpay_signature }
//      -> we check the HMAC signature (proves Razorpay signed it with OUR secret),
//         double-check the payment with Razorpay's API, then write the order from
//         the saved intent (not from anything the client sends now).
const crypto = require('crypto');
const express = require('express');
const Razorpay = require('razorpay');

const { db, FieldValue } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');
const { requireShopper, requireUser } = require('../middleware/auth');
const { createOrder } = require('../services/orders');
const { notifyOrderPlaced } = require('../services/notifications');
const { priceCart, validateAddress } = require('../services/pricing');

const router = express.Router();

let razorpay;
function rzp() {
  if (!razorpay) {
    razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });
  }
  return razorpay;
}

/** Constant-time comparison of the expected and received HMAC signatures. */
function isValidSignature(orderId, paymentId, signature) {
  const expected = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature || ''));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

router.post('/create-order', requireUser, requireShopper, async (req, res) => {
  const cart = await priceCart(req.body.items, req.user);
  const address = validateAddress(req.body.address);

  const rzpOrder = await rzp().orders.create({
    amount: Math.round(cart.total * 100), // paise
    currency: 'INR',
    receipt: `u_${req.user.uid.slice(0, 8)}_${Date.now()}`,
    notes: { uid: req.user.uid, role: req.user.role },
  });

  // Server-side snapshot of exactly what is being paid for.
  await db.doc(`paymentIntents/${rzpOrder.id}`).set({
    uid: req.user.uid,
    cart,
    address,
    amount: rzpOrder.amount,
    createdAt: FieldValue.serverTimestamp(),
    orderId: null,
  });

  res.json({
    razorpayOrderId: rzpOrder.id,
    amount: rzpOrder.amount,
    currency: rzpOrder.currency,
    keyId: process.env.RAZORPAY_KEY_ID, // public key id, safe to send
    total: cart.total,
    prefill: { name: req.user.name || '', email: req.user.email || '', contact: req.user.phone || '' },
  });
});

router.post('/verify', requireUser, requireShopper, async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body || {};
  if (!orderId || !paymentId || !signature) throw httpError(400, 'Missing payment details.');

  if (!isValidSignature(orderId, paymentId, signature)) {
    throw httpError(400, 'Payment verification failed (invalid signature).');
  }

  const intentSnap = await db.doc(`paymentIntents/${orderId}`).get();
  if (!intentSnap.exists || intentSnap.data().uid !== req.user.uid) throw httpError(404, 'Payment not found.');
  const intent = intentSnap.data();

  // Already turned into an order (e.g. the app retried)? Return the same order.
  if (intent.orderId) return res.json({ orderId: intent.orderId, orderNumber: intent.orderNumber, duplicate: true });

  // Belt and braces: confirm with Razorpay that this payment belongs to this
  // order, for the right amount, and actually went through.
  const payment = await rzp().payments.fetch(paymentId);
  if (payment.order_id !== orderId || payment.amount !== intent.amount || !['authorized', 'captured'].includes(payment.status)) {
    throw httpError(400, 'Payment could not be confirmed.');
  }

  let result;
  try {
    result = await createOrder({
      user: req.user,
      cart: intent.cart,
      address: intent.address,
      payment: { method: 'razorpay', status: 'paid', razorpayOrderId: orderId, razorpayPaymentId: paymentId },
      intentId: orderId,
    });
  } catch (err) {
    // Paid but we can't fulfil (stock ran out between checkout and payment): refund.
    if (err.status === 409) {
      await rzp().payments.refund(paymentId, { amount: payment.amount }).catch((e) =>
        console.error('[payments] refund failed', paymentId, e?.error?.description || e.message)
      );
    }
    throw err;
  }

  if (!result.duplicate) await notifyOrderPlaced(result.orderId).catch(() => {});
  res.json(result);
});

module.exports = router;
