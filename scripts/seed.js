/**
 * Firestore seed script: products (with AI product photos) + admin user.
 *
 *   node seed.js --sample          3 sample products only (1 purifier, 1 filter, 1 spare)
 *   node seed.js                   all 55 products + admin user
 *   node seed.js --regen           also regenerate images that already exist
 *   node seed.js --only=slug1,slug2  limit to specific products (combine with --regen)
 *
 * Idempotent: product doc IDs are their slugs, so re-running updates in place.
 * Resumable: products that already have an imageUrl skip image generation.
 *
 * Secrets come from ../api/.env (never hardcoded, never printed).
 * Images: Pollinations (FLUX.1-schnell) -> Cloudinary folder califnco/products/.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'api', '.env'), quiet: true });

const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
const cloudinary = require('cloudinary').v2;
const catalog = require('./products');

// ---------- config ----------
const REQUIRED = [
  'FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY',
  'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET',
  'POLLINATIONS_API_KEY',
];
const args = process.argv.slice(2);
const SAMPLE = args.includes('--sample');
const REGEN = args.includes('--regen');
const ONLY = (args.find((a) => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
if (!SAMPLE) REQUIRED.push('ADMIN_EMAIL', 'ADMIN_PASSWORD');

const missing = REQUIRED.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing in api/.env: ${missing.join(', ')}`);
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    // .env stores the key on one line with literal "\n"; the SDK needs real newlines.
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});
const db = getFirestore();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

// ---------- helpers ----------
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Small deterministic hash so seeds/prices don't change between runs.
const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

const MIN_DEALER_QTY = { 'Water Purifiers': 5, Dispensers: 3, Pumps: 5, Filters: 20, Spares: 25 };

// Dealer price: 20–30% below customer price. Prices ≥ ₹1000 end in 9 (e.g. 14,249);
// cheaper spares are just rounded, because the "ends in 9" trick would push
// a ₹79 item outside the 20–30% band.
function dealerPriceFor(customerPrice, slug) {
  const discount = 0.2 + (hash(slug) % 11) / 100;
  const raw = customerPrice * (1 - discount);
  if (customerPrice < 1000) return Math.round(raw);
  return Math.round(raw / 10) * 10 - 1;
}

function buildPrompt(p) {
  return (
    `Professional e-commerce studio product photograph of ${p.subject}. ` +
    'Single product, centered, full product visible, isolated on a pure white seamless background, ' +
    'soft even studio lighting, subtle soft shadow beneath, sharp focus, photorealistic, high detail, ' +
    'catalogue style. No text, no logos, no watermark, no people, no hands.'
  );
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Pollinations image API. Retries on rate limits / server errors.
async function generateImage(p, slug) {
  const url =
    `https://gen.pollinations.ai/image/${encodeURIComponent(buildPrompt(p))}` +
    `?model=flux&width=1024&height=1024&seed=${hash(slug) % 100000}&nologo=true&enhance=false&safe=true`;

  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` },
      signal: AbortSignal.timeout(180_000),
    });
    const type = res.headers.get('content-type') || '';
    if (res.ok && type.startsWith('image/')) {
      return { buffer: Buffer.from(await res.arrayBuffer()), type };
    }
    const body = (await res.text()).slice(0, 300);
    const retryable = res.status === 429 || res.status >= 500;
    console.warn(`  image attempt ${attempt} failed: HTTP ${res.status} ${body}`);
    if (!retryable || attempt === 4) throw new Error(`Pollinations HTTP ${res.status}`);
    await sleep(5000 * attempt);
  }
}

async function uploadToCloudinary({ buffer, type }, slug) {
  const dataUri = `data:${type};base64,${buffer.toString('base64')}`;
  const result = await cloudinary.uploader.upload(dataUri, {
    folder: 'califnco/products',
    public_id: slug,
    overwrite: true,
    invalidate: true, // purge CDN cache when regenerating
    resource_type: 'image',
  });
  return result.secure_url;
}

// ---------- products ----------
const SAMPLE_SLUGS = [
  'aquapure-elite-ro-uv-uf-water-purifier',
  'sediment-filter-cartridge-10',
  'smps-adaptor-24v-2-5a',
];

async function seedProducts() {
  let items = catalog.map((p) => ({ ...p, slug: slugify(p.name) }));
  if (SAMPLE) items = items.filter((p) => SAMPLE_SLUGS.includes(p.slug));
  if (ONLY.length) items = items.filter((p) => ONLY.includes(p.slug));
  console.log(`Seeding ${items.length} product(s)...`);

  const results = [];
  for (const [i, p] of items.entries()) {
    const ref = db.collection('products').doc(p.slug);
    const existing = await ref.get();
    const prev = existing.exists ? existing.data() : {};

    let imageUrl = prev.imageUrl || null;
    if (!imageUrl || REGEN) {
      process.stdout.write(`[${i + 1}/${items.length}] ${p.name}: generating image... `);
      try {
        const img = await generateImage(p, p.slug);
        imageUrl = await uploadToCloudinary(img, p.slug);
        console.log('uploaded');
      } catch (err) {
        // Keep going; the product is still written and a re-run will retry the image.
        console.log(`FAILED (${err.message})`);
      }
    } else {
      console.log(`[${i + 1}/${items.length}] ${p.name}: image exists, skipping`);
    }

    const h = hash(p.slug);
    const { subject, ...fields } = p; // `subject` is only for the image prompt
    await ref.set(
      {
        ...fields,
        dealerPrice: dealerPriceFor(p.customerPrice, p.slug),
        minDealerQty: MIN_DEALER_QTY[p.category],
        stock: prev.stock ?? 20 + (h % 180),
        rating: Math.round((3.9 + (h % 10) / 10) * 10) / 10, // 3.9 – 4.8
        featured: h % 4 === 0,
        imageUrl,
        active: true,
        createdAt: prev.createdAt ?? FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    results.push({ name: p.name, imageUrl });
  }
  return results;
}

// ---------- admin user ----------
async function seedAdmin() {
  const auth = getAuth();
  const email = process.env.ADMIN_EMAIL;
  let user;
  try {
    user = await auth.getUserByEmail(email);
    // Keep the password in sync with .env so re-running always gives a working login.
    await auth.updateUser(user.uid, { password: process.env.ADMIN_PASSWORD });
    console.log('Admin auth user exists, password synced with .env');
  } catch (err) {
    if (err.code !== 'auth/user-not-found') throw err;
    user = await auth.createUser({ email, password: process.env.ADMIN_PASSWORD, displayName: 'Admin' });
    console.log('Admin auth user created');
  }
  const ref = db.collection('users').doc(user.uid);
  const prev = await ref.get();
  await ref.set(
    {
      name: 'Admin',
      email,
      role: 'admin',
      createdAt: prev.exists && prev.data().createdAt ? prev.data().createdAt : FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
  console.log('users/{uid}.role = admin');
}

(async () => {
  const results = await seedProducts();
  if (!SAMPLE) await seedAdmin();

  console.log('\nImage URLs:');
  for (const r of results) console.log(`- ${r.name}\n  ${r.imageUrl || '(no image yet: re-run to retry)'}`);
  const failed = results.filter((r) => !r.imageUrl).length;
  console.log(`\nDone. ${results.length - failed}/${results.length} products have images.`);
  process.exit(failed ? 2 : 0);
})().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
