// Firebase Admin SDK (server-side). Bypasses Firestore security rules, so only
// trusted server code (this API) uses it.
const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

if (!getApps().length) {
  initializeApp({
    credential: cert({
      projectId: process.env.FIREBASE_PROJECT_ID,
      clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      // .env / Vercel store the key on one line with literal "\n"; the SDK needs real newlines.
      privateKey: (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    }),
  });
}

module.exports = {
  db: getFirestore(),
  adminAuth: getAuth(),
  messaging: getMessaging(),
  FieldValue,
  Timestamp,
};
