/**
 * Creates (or resets) the shared demo accounts listed in README.md:
 *   customer@aquapure.com   customer
 *   dealer@aquapure.com     dealer, already approved
 *   demo.admin@aquapure.com admin (separate from the private ADMIN_EMAIL account)
 *
 *   node create-demo-accounts.js
 *
 * Safe to re-run: it resets each password and role. Phone numbers are left
 * empty on purpose so demo orders never send SMS to a real stranger's number.
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'api', '.env'), quiet: true });
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});
const auth = getAuth();
const db = getFirestore();

const address = { line: '12, MG Road, Near Lulu Mall', city: 'Kochi', state: 'Kerala', pincode: '682024', lat: 10.0271, lng: 76.3083 };

// Passwords come from api/.env (DEMO_*_PASSWORD), never from code.
const ACCOUNTS = [
  { email: 'customer@aquapure.com', password: process.env.DEMO_CUSTOMER_PASSWORD, doc: { name: 'Demo Customer', role: 'customer', referralCode: 'AQDEMO01' } },
  {
    email: 'dealer@aquapure.com',
    password: process.env.DEMO_DEALER_PASSWORD,
    doc: { name: 'Demo Dealer', role: 'dealer', dealerStatus: 'approved', businessName: 'Demo Water Solutions', gstin: '32ABCDE1234F1Z5', referralCode: 'AQDEMO02' },
  },
  { email: 'demo.admin@aquapure.com', password: process.env.DEMO_ADMIN_PASSWORD, doc: { name: 'Demo Admin', role: 'admin' } },
];

(async () => {
  const unset = ['DEMO_CUSTOMER_PASSWORD', 'DEMO_DEALER_PASSWORD', 'DEMO_ADMIN_PASSWORD'].filter((k) => !process.env[k]);
  if (unset.length) throw new Error(`Set ${unset.join(', ')} in api/.env`);
  for (const a of ACCOUNTS) {
    let user;
    try {
      user = await auth.getUserByEmail(a.email);
      await auth.updateUser(user.uid, { password: a.password, displayName: a.doc.name });
    } catch (e) {
      if (e.code !== 'auth/user-not-found') throw e;
      user = await auth.createUser({ email: a.email, password: a.password, displayName: a.doc.name });
    }
    const ref = db.doc(`users/${user.uid}`);
    const existing = await ref.get();
    await ref.set(
      {
        email: a.email,
        phone: '',
        address: a.doc.role === 'admin' ? null : address,
        ...(existing.exists ? {} : { fcmTokens: [], createdAt: FieldValue.serverTimestamp() }),
        ...a.doc,
      },
      { merge: true }
    );
    console.log(`${a.email.padEnd(26)} ${a.doc.role}${a.doc.dealerStatus ? ` (${a.doc.dealerStatus})` : ''}`);
  }
  process.exit(0);
})().catch((e) => {
  console.error('FAILED', e.message);
  process.exit(1);
});
