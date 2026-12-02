// Cancelling orders.
//   cancelOrder(): the customer cancels their own order (only while placed/confirmed).
//   handleCancellation(): side effects, run after ANY cancel (customer or admin):
//   1. Put the items back in stock (once: guarded by order.restockedAt in a transaction).
//   2. Refund online payments through Razorpay (once: guarded by payment.status).
// Both steps are idempotent, so calling this twice is harmless.
const Razorpay = require('razorpay');

const { db, FieldValue, Timestamp } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');

// Customers may cancel until the order ships.
const CUSTOMER_CANCELLABLE = ['placed', 'confirmed'];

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
    await orderRef.update({
      'payment.status': 'refunded',
      'payment.refundId': r.id,
      'payment.refundAmount': (r.amount || 0) / 100,
      'payment.refundStatus': r.status || 'processed',
      'payment.refundedAt': FieldValue.serverTimestamp(),
      'payment.refundError': FieldValue.delete(),
    });
    return `refunded (${r.id})`;
  } catch (err) {
    // Razorpay rejects with { statusCode, error: { description } }, not an Error.
    const msg = String(err?.error?.description || err?.error?.reason || err?.message || `Razorpay error ${err?.statusCode || ''}`).trim();
    console.error('[cancel] refund failed', o.orderNumber, msg);
    // Recorded so the customer sees "refund in progress" and the admin sees the error.
    try {
      await orderRef.update({ 'payment.refundError': msg.slice(0, 300) });
    } catch (e) {
      console.error('[cancel] could not record refund error', e.message);
    }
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

/**
 * Customer cancels their own order. Status check + write happen in one transaction,
 * so a customer cancel can't race with the admin marking the order shipped.
 * Returns { alreadyCancelled } so repeated taps are harmless.
 */
async function cancelOrder({ orderId, user, reason }) {
  const orderRef = db.doc(`orders/${orderId}`);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(orderRef);
    // Same 404 for "missing" and "not yours", so order IDs can't be probed.
    if (!snap.exists || snap.data().userId !== user.uid) throw httpError(404, 'Order not found');
    const o = snap.data();
    if (o.status === 'cancelled') return { alreadyCancelled: true };
    if (!CUSTOMER_CANCELLABLE.includes(o.status)) {
      throw httpError(409, `This order is already ${o.status} and can't be cancelled. Please contact support.`);
    }
    tx.update(orderRef, {
      status: 'cancelled',
      statusHistory: FieldValue.arrayUnion({ status: 'cancelled', at: Timestamp.now() }),
      cancelledBy: 'customer',
      cancelReason: typeof reason === 'string' ? reason.trim().slice(0, 200) : '',
      cancelledAt: FieldValue.serverTimestamp(),
    });
    return { alreadyCancelled: false };
  });
}

module.exports = { cancelOrder, handleCancellation, CUSTOMER_CANCELLABLE };
