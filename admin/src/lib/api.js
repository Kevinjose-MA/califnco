// Calls to /api with the admin's Firebase ID token (the API checks role == admin).
import { auth } from './firebase';

const BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export async function notifyOrderStatus(orderId) {
  if (!BASE) throw new Error('VITE_API_URL is not set');
  const token = await auth.currentUser.getIdToken();
  const res = await fetch(`${BASE}/api/notify/order-status`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ orderId }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Notify failed (${res.status})`);
  }
  return res.json();
}
