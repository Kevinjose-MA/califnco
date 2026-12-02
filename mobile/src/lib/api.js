// Tiny client for our Express API. Every call sends the user's Firebase ID token,
// which the API verifies (and uses to look up the user's role) before doing anything.
import { auth } from '@/lib/firebase';

const BASE = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '');

async function request(path, { method = 'GET', body, timeoutMs = 20000 } = {}) {
  if (!BASE) throw new Error('EXPO_PUBLIC_API_URL is not set in mobile/.env');
  const token = await auth.currentUser?.getIdToken();

  // AbortController + setTimeout (AbortSignal.timeout isn't available on every RN engine).
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(`${BASE}/api${path}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new Error("Can't reach the AquaPure server. Check your internet connection and try again.");
  } finally {
    clearTimeout(timer);
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  /** { items:[{productId, qty}], address } -> { razorpayOrderId, amount, keyId, prefill, total } */
  createPaymentOrder: (payload) => request('/payments/create-order', { method: 'POST', body: payload }),
  /** Razorpay handler response -> { orderId, orderNumber } */
  verifyPayment: (rzpResponse) => request('/payments/verify', { method: 'POST', body: rzpResponse }),
  /** { items, address } -> { orderId, orderNumber } */
  placeCodOrder: (payload) => request('/orders/cod', { method: 'POST', body: payload }),
  /** Cancel your own order (placed/confirmed only) -> { ok, cancellation: { restocked, refund } } */
  cancelOrder: (orderId, reason) =>
    request(`/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST', body: { reason }, timeoutMs: 30000 }),
};
