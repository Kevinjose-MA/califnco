// Writes orders to Firestore inside a transaction so that:
//   - the human-friendly order number (AQ-1001, AQ-1002, ...) never repeats,
//   - stock is re-checked and decremented atomically (no overselling),
//   - a payment can only ever create ONE order (idempotent verify).
const { db, FieldValue, Timestamp } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');

const FIRST_ORDER_NUMBER = 1001;

/**
 * @param {object} p
 * @param {object} p.user      verified caller (uid, name, role, ...)
 * @param {object} p.cart      result of priceCart()
 * @param {object} p.address   validated address
 * @param {object} p.payment   { method, status, razorpayOrderId?, razorpayPaymentId? }
 * @param {string} [p.intentId] paymentIntents doc to mark as used (Razorpay flow)
 */
async function createOrder({ user, cart, address, payment, intentId }) {
  const orderRef = db.collection('orders').doc();
  const counterRef = db.doc('counters/orders');
  const intentRef = intentId ? db.doc(`paymentIntents/${intentId}`) : null;

  return db.runTransaction(async (tx) => {
    // ---- reads (Firestore requires all reads before writes) ----
    const productRefs = cart.items.map((l) => db.doc(`products/${l.productId}`));
    const [counterSnap, intentSnap, ...productSnaps] = await Promise.all([
      tx.get(counterRef),
      intentRef ? tx.get(intentRef) : Promise.resolve(null),
      ...productRefs.map((r) => tx.get(r)),
    ]);

    // Idempotency: if this payment already produced an order, return that one.
    if (intentSnap?.exists && intentSnap.data().orderId) {
      return { orderId: intentSnap.data().orderId, orderNumber: intentSnap.data().orderNumber, duplicate: true };
    }

    productSnaps.forEach((snap, i) => {
      const line = cart.items[i];
      if ((snap.data()?.stock ?? 0) < line.qty) {
        throw httpError(409, `${line.name} just went out of stock. Your payment will be refunded.`);
      }
    });

    const next = counterSnap.exists ? counterSnap.data().next : FIRST_ORDER_NUMBER;
    const orderNumber = `AQ-${next}`;

    // ---- writes ----
    tx.set(counterRef, { next: next + 1 }, { merge: true });
    productSnaps.forEach((snap, i) => tx.update(snap.ref, { stock: FieldValue.increment(-cart.items[i].qty) }));

    tx.set(orderRef, {
      orderNumber,
      userId: user.uid,
      userName: user.name || '',
      userEmail: user.email || '',
      userPhone: user.phone || '',
      userRole: user.role,
      businessName: user.role === 'dealer' ? user.businessName || '' : null,
      items: cart.items,
      subtotal: cart.subtotal,
      total: cart.total,
      isBulk: cart.isBulk,
      address,
      payment: {
        method: payment.method,
        status: payment.status,
        razorpayOrderId: payment.razorpayOrderId || null,
        razorpayPaymentId: payment.razorpayPaymentId || null,
      },
      status: 'placed',
      // serverTimestamp() isn't allowed inside arrays, so use the server clock.
      statusHistory: [{ status: 'placed', at: Timestamp.now() }],
      createdAt: FieldValue.serverTimestamp(),
    });

    if (intentRef) tx.update(intentRef, { orderId: orderRef.id, orderNumber, usedAt: FieldValue.serverTimestamp() });

    return { orderId: orderRef.id, orderNumber, duplicate: false };
  });
}

module.exports = { createOrder };
