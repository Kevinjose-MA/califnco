// Cash on delivery: same server-side pricing, no payment step.
const express = require('express');

const { requireShopper, requireUser } = require('../middleware/auth');
const { createOrder } = require('../services/orders');
const { notifyOrderPlaced } = require('../services/notifications');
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

module.exports = router;
