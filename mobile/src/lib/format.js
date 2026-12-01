// Small pure helpers shared by screens.

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/** ₹18,999 */
export const formatINR = (n) => inr.format(Math.round(Number(n) || 0));

export const isDealer = (profile) => profile?.role === 'dealer';

/** Price a given user actually pays. Dealers get dealerPrice; everyone else customerPrice. */
export const unitPriceFor = (product, profile) =>
  isDealer(profile) ? product.dealerPrice : product.customerPrice;

/** Smallest quantity a user may order of a product. */
export const minQtyFor = (product, profile) =>
  isDealer(profile) ? Math.max(1, product.minDealerQty || 1) : 1;

/** Largest quantity: capped by stock, and to 10 for retail customers. */
export const maxQtyFor = (product, profile) => {
  const stock = Number.isFinite(product.stock) ? product.stock : 99;
  return isDealer(profile) ? Math.max(stock, minQtyFor(product, profile)) : Math.min(10, Math.max(1, stock));
};

export const discountPercent = (product) =>
  Math.round((1 - product.dealerPrice / product.customerPrice) * 100);

/**
 * Insert a Cloudinary transformation so lists download small images.
 * https://res.cloudinary.com/x/image/upload/v1/a.jpg -> .../upload/w_400,c_limit,q_auto,f_auto/v1/a.jpg
 */
export function cloudinaryUrl(url, width = 400) {
  if (!url || !url.includes('/image/upload/')) return url;
  return url.replace('/image/upload/', `/image/upload/w_${width},c_limit,q_auto,f_auto/`);
}

/** Friendly Firebase Auth error messages. */
export function authErrorMessage(err) {
  const code = err?.code || '';
  const map = {
    'auth/invalid-email': 'That email address looks invalid.',
    'auth/missing-password': 'Please enter your password.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account found with that email.',
    'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
    'auth/weak-password': 'Password should be at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a minute and try again.',
    'auth/network-request-failed': 'No internet connection. Check your network and retry.',
  };
  return map[code] || err?.message || 'Something went wrong. Please try again.';
}

/** e.g. AQ7K2M9P — shown on the profile as the user's referral code. */
export function makeReferralCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = 'AQ';
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}
