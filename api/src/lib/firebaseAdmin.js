// Firebase Admin SDK (server-side). Bypasses Firestore security rules, so only
// trusted server code (this API) uses it.
//
// Initialised lazily on first use: if the credentials are misconfigured
// (e.g. on Vercel), the function still starts, /api/health reports the
// problem, and other routes return a clear 500 instead of crashing.
const { cert, getApps, initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

/**
 * Accepts the private key in any of the forms it ends up in:
 *   - one line with literal "\n" (our .env format)
 *   - real newlines (some hosting dashboards convert them)
 *   - wrapped in quotes (pasting a .env line into Vercel keeps the quotes)
 */
function normalizePrivateKey(raw = '') {
  let key = raw.trim();
  if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
    key = key.slice(1, -1);
  }
  return key.replace(/\\n/g, '\n');
}

let initError = null;

function ensureApp() {
  if (getApps().length) return true;
  if (initError) return false;
  try {
    initializeApp({
      credential: cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY),
      }),
    });
    return true;
  } catch (err) {
    initError = err;
    console.error('[firebase-admin] init failed:', err.message);
    return false;
  }
}

/** Creates the SDK object on first property access, so `db.doc(...)` works as usual. */
function lazy(factory) {
  let instance;
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (!instance) {
          if (!ensureApp()) {
            const err = new Error(`Server misconfigured: Firebase Admin could not start (${initError.message})`);
            err.status = 500;
            throw err;
          }
          instance = factory();
        }
        const value = instance[prop];
        return typeof value === 'function' ? value.bind(instance) : value;
      },
    }
  );
}

/** For /api/health: is Firebase usable, and if not, why (no secrets in the message). */
function firebaseStatus() {
  return ensureApp() ? 'ok' : `error: ${initError.message}`;
}

module.exports = {
  db: lazy(getFirestore),
  adminAuth: lazy(getAuth),
  messaging: lazy(getMessaging),
  FieldValue,
  Timestamp,
  firebaseStatus,
  normalizePrivateKey,
};
