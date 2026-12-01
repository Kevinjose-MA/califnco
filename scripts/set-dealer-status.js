/**
 * Approve or reject a dealer from the command line (handy before the admin panel exists).
 *
 *   node set-dealer-status.js dealer@example.com approved
 *   node set-dealer-status.js dealer@example.com rejected
 *   node set-dealer-status.js dealer@example.com pending
 */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', 'api', '.env'), quiet: true });
const { initializeApp, cert } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');

const [email, status] = process.argv.slice(2);
if (!email || !['approved', 'rejected', 'pending'].includes(status)) {
  console.error('Usage: node set-dealer-status.js <email> <approved|rejected|pending>');
  process.exit(1);
}

initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
});

(async () => {
  const user = await getAuth().getUserByEmail(email);
  const ref = getFirestore().doc(`users/${user.uid}`);
  const snap = await ref.get();
  if (!snap.exists || snap.data().role !== 'dealer') throw new Error(`${email} is not a dealer account`);
  await ref.update({ dealerStatus: status });
  console.log(`${email} -> dealerStatus: ${status}`);
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
