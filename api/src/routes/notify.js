// Called by the admin panel after it changes an order's status.
// The admin panel already wrote the new status to Firestore; this endpoint
// only sends the customer notifications (push, email, SMS), which need server
// secrets and so can't run in the browser.
const express = require('express');

const { db } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');
const { requireAdmin, requireUser } = require('../middleware/auth');
const { notifyOrderStatus } = require('../services/notifications');

const router = express.Router();

router.post('/order-status', requireUser, requireAdmin, async (req, res) => {
  const { orderId } = req.body || {};
  if (typeof orderId !== 'string' || !orderId) throw httpError(400, 'orderId is required');

  const snap = await db.doc(`orders/${orderId}`).get();
  if (!snap.exists) throw httpError(404, 'Order not found');

  const result = await notifyOrderStatus(orderId, snap.data().status);
  res.json({ ok: true, ...(result || {}) });
});

module.exports = router;
