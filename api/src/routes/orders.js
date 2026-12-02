// POST /cod          cash on delivery: same server-side pricing, no payment step.
// POST /:id/cancel    customer cancels their own order (before it ships).
const express = require('express');

const { requireShopper, requireUser } = require('../middleware/auth');
const { cancelOrder, handleCancellation } = require('../services/cancellation');
const { createOrder } = require('../services/orders');
const { notifyOrderPlaced, notifyOrderStatus } = require('../services/notifications');
const { priceCart, validateAddress } = require('../services/pricing');

const router = express.Router();

router.post('/cod', requireUser, requireShopper, async (req, res) => {
  const cart = await priceCart(req.body.items, req.user);
  const address = validateAddress(req.body.address);

  const result = await createOrder({
    user: req.user,
    cart,
    address,
    payment: { method: 'cod', status: 'pending' },
  });

  await notifyOrderPlaced(result.orderId).catch(() => {});
  res.status(201).json(result);
});

router.post('/:id/cancel', requireUser, async (req, res) => {
  const orderId = String(req.params.id || '');
  const { alreadyCancelled } = await cancelOrder({ orderId, user: req.user, reason: req.body?.reason });

  // Restock + refund are idempotent, so they also safely finish a previous
  // attempt that was interrupted. Notify only on the first cancel.
  const cancellation = await handleCancellation(orderId);
  const notified = alreadyCancelled ? undefined : await notifyOrderStatus(orderId, 'cancelled');
  res.json({ ok: true, alreadyCancelled, cancellation, notified });
});

module.exports = router;
