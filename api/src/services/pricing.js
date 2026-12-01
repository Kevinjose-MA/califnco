// Server-side price calculation. NEVER trust prices or totals from the client:
// the app only sends { productId, qty }; we read prices from Firestore and pick
// customerPrice or dealerPrice from the caller's role.
const { db } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');

const MAX_LINES = 50;
const MAX_RETAIL_QTY = 10;

/**
 * @param {Array<{productId: string, qty: number}>} items  from the client
 * @param {{ role: string }} user                          from the verified token
 * @returns {{ items, subtotal, total, isBulk }}           priced on the server
 */
async function priceCart(items, user) {
  if (!Array.isArray(items) || items.length === 0) throw httpError(400, 'Your cart is empty.');
  if (items.length > MAX_LINES) throw httpError(400, 'Too many items in one order.');

  // Merge duplicate lines and validate quantities are positive integers.
  const qtyById = new Map();
  for (const it of items) {
    const qty = Number(it?.qty);
    if (typeof it?.productId !== 'string' || !Number.isInteger(qty) || qty < 1) {
      throw httpError(400, 'Invalid cart item.');
    }
    qtyById.set(it.productId, (qtyById.get(it.productId) || 0) + qty);
  }

  const refs = [...qtyById.keys()].map((id) => db.doc(`products/${id}`));
  const snaps = await db.getAll(...refs);
  const isDealer = user.role === 'dealer';

  const priced = snaps.map((snap) => {
    const p = snap.data();
    if (!snap.exists || !p.active) throw httpError(400, 'A product in your cart is no longer available.');
    const qty = qtyById.get(snap.id);

    if (isDealer && qty < (p.minDealerQty || 1)) {
      throw httpError(400, `${p.name}: minimum dealer order is ${p.minDealerQty} units.`);
    }
    if (!isDealer && qty > MAX_RETAIL_QTY) {
      throw httpError(400, `${p.name}: maximum ${MAX_RETAIL_QTY} units per order.`);
    }
    if (qty > (p.stock ?? 0)) {
      throw httpError(409, `${p.name}: only ${p.stock} left in stock.`);
    }

    const unitPrice = isDealer ? p.dealerPrice : p.customerPrice;
    return { productId: snap.id, name: p.name, qty, unitPrice, imageUrl: p.imageUrl || null };
  });

  const subtotal = priced.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  // Delivery is free; no taxes added on top (prices are GST-inclusive).
  return { items: priced, subtotal, total: subtotal, isBulk: isDealer };
}

/** Basic address validation; the shape matches users.address in Firestore. */
function validateAddress(a) {
  const s = (v) => (typeof v === 'string' ? v.trim() : '');
  const address = {
    line: s(a?.line),
    city: s(a?.city),
    state: s(a?.state),
    pincode: s(a?.pincode),
    lat: Number.isFinite(a?.lat) ? a.lat : null,
    lng: Number.isFinite(a?.lng) ? a.lng : null,
  };
  if (address.line.length < 5) throw httpError(400, 'Please enter your full street address.');
  if (!address.city || !address.state) throw httpError(400, 'Please enter city and state.');
  if (!/^[1-9]\d{5}$/.test(address.pincode)) throw httpError(400, 'Please enter a valid 6-digit pincode.');
  return address;
}

module.exports = { priceCart, validateAddress };
