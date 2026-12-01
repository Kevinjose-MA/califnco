// Called by the admin panel after it changes an order's status.
// The admin panel already wrote the new status to Firestore; this endpoint does
// the follow-up work that needs server secrets and so can't run in the browser:
//   - on 'cancelled': put stock back and refund Razorpay payments (once)
//   - always: notify the customer (push, email, SMS)
const express = require('express');

const { db } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');
const { requireAdmin, requireUser } = require('../middleware/auth');
const { handleCancellation } = require('../services/cancellation');
const { notifyOrderStatus } = require('../services/notifications');

const router = express.Router();

router.post('/order-status', requireUser, requireAdmin, async (req, res) => {
  const { orderId } = req.body || {};
  if (typeof orderId !== 'string' || !orderId) throw httpError(400, 'orderId is required');

  const snap = await db.doc(`orders/${orderId}`).get();
  if (!snap.exists) throw httpError(404, 'Order not found');
  const { status } = snap.data();

  // Cancelling has server-side consequences (stock, refund) that need secrets
  // and must run exactly once; do them before telling the customer.
  const cancellation = status === 'cancelled' ? await handleCancellation(orderId) : undefined;

  const result = await notifyOrderStatus(orderId, status);
  res.json({ ok: true, ...(result || {}), ...(cancellation ? { cancellation } : {}) });
});

module.exports = router;
