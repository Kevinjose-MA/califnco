// Endpoints for the daily Instagram automation (n8n or the Node/GitHub Actions
// fallback). Protected by a shared secret header, not by user login:
//   x-automation-secret: <AUTOMATION_SECRET>
//
// GET  /automation/next-product  -> the next product to feature (round-robin)
// POST /automation/log           -> record the attempt; advances the rotation
//                                   only when the post was actually published
const crypto = require('crypto');
const express = require('express');

const { db, FieldValue } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');

const router = express.Router();

function requireAutomationSecret(req, _res, next) {
  const expected = process.env.AUTOMATION_SECRET || '';
  const got = req.get('x-automation-secret') || '';
  const a = Buffer.from(expected);
  const b = Buffer.from(got);
  if (!expected || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(httpError(401, 'Invalid automation secret'));
  }
  return next();
}

router.use(requireAutomationSecret);

/** Active products in a stable order (by slug), so the rotation is predictable. */
async function activeProducts() {
  const snap = await db.collection('products').where('active', '==', true).get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.id.localeCompare(b.id));
}

router.get('/next-product', async (_req, res) => {
  const products = await activeProducts();
  if (!products.length) throw httpError(404, 'No active products');

  const state = (await db.doc('automation/state').get()).data() || {};
  const last = Number.isInteger(state.lastPostedProductIndex) ? state.lastPostedProductIndex : -1;
  const index = (last + 1) % products.length;
  const p = products[index];

  res.json({
    index,
    total: products.length,
    product: {
      id: p.id,
      name: p.name,
      category: p.category,
      brand: p.brand,
      description: p.description,
      specs: p.specs || {},
      customerPrice: p.customerPrice,
      imageUrl: p.imageUrl || null,
    },
  });
});

router.post('/log', async (req, res) => {
  const b = req.body || {};
  const status = ['posted', 'dry_run', 'failed'].includes(b.status) ? b.status : null;
  if (!status || typeof b.productId !== 'string') throw httpError(400, 'status and productId are required');

  const str = (v, max = 3000) => (typeof v === 'string' ? v.slice(0, max) : null);
  const ref = await db.collection('automationPosts').add({
    productId: b.productId,
    productName: str(b.productName, 200),
    index: Number.isInteger(b.index) ? b.index : null,
    status,
    caption: str(b.caption),
    hashtags: Array.isArray(b.hashtags) ? b.hashtags.slice(0, 30).map((h) => String(h).slice(0, 60)) : [],
    imageUrl: str(b.imageUrl, 500),
    imageSource: str(b.imageSource, 50),
    igMediaId: str(b.igMediaId, 100),
    permalink: str(b.permalink, 500),
    error: str(b.error, 1000),
    runner: str(b.runner, 50), // 'n8n' or 'github-actions'
    createdAt: FieldValue.serverTimestamp(),
  });

  // Only a real post moves the rotation forward, so a failed day retries the same product.
  if (status === 'posted' && Number.isInteger(b.index)) {
    await db.doc('automation/state').set(
      { lastPostedProductIndex: b.index, lastPostedAt: FieldValue.serverTimestamp(), lastProductId: b.productId },
      { merge: true }
    );
  }

  res.status(201).json({ ok: true, id: ref.id, advanced: status === 'posted' });
});

module.exports = router;
