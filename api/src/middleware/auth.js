// Verifies the Firebase ID token sent by the app/admin panel:
//   Authorization: Bearer <idToken>
// and loads the caller's users/{uid} profile so routes know their role.
const { adminAuth, db } = require('../lib/firebaseAdmin');
const { httpError } = require('../lib/httpError');

async function requireUser(req, _res, next) {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(httpError(401, 'Missing auth token'));

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token);
  } catch {
    return next(httpError(401, 'Invalid or expired session. Please log in again.'));
  }

  const snap = await db.doc(`users/${decoded.uid}`).get();
  if (!snap.exists) return next(httpError(403, 'Profile not found'));

  req.user = { uid: decoded.uid, ...snap.data() };
  return next();
}

/** Customers and approved dealers may place orders; pending/rejected dealers may not. */
function requireShopper(req, _res, next) {
  const { role, dealerStatus } = req.user;
  if (role === 'dealer' && dealerStatus !== 'approved') {
    return next(httpError(403, 'Your dealer account is awaiting approval.'));
  }
  return next();
}

function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') return next(httpError(403, 'Admins only'));
  return next();
}

module.exports = { requireUser, requireShopper, requireAdmin };
