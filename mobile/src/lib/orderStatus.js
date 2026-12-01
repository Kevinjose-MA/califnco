// Order status labels, colours and the timeline shown to customers.
export const ORDER_STEPS = ['placed', 'confirmed', 'shipped', 'delivered'];

export const STATUS_META = {
  placed: { label: 'Placed', tone: 'primary', icon: 'receipt-outline', hint: 'We have received your order.' },
  confirmed: { label: 'Confirmed', tone: 'primary', icon: 'checkmark-done-outline', hint: 'Your order is confirmed and being packed.' },
  shipped: { label: 'Shipped', tone: 'warning', icon: 'car-outline', hint: 'Your order is on the way.' },
  delivered: { label: 'Delivered', tone: 'success', icon: 'home-outline', hint: 'Delivered. Enjoy pure water!' },
  cancelled: { label: 'Cancelled', tone: 'danger', icon: 'close-circle-outline', hint: 'This order was cancelled.' },
};

export const PAYMENT_META = {
  paid: { label: 'Paid', tone: 'success' },
  pending: { label: 'Pay on delivery', tone: 'warning' },
  failed: { label: 'Payment failed', tone: 'danger' },
  refunded: { label: 'Refunded', tone: 'primary' },
};

/** Firestore Timestamp | Date | null -> Date | null */
export const toDate = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);

export function formatDateTime(t) {
  const d = toDate(t);
  if (!d) return '';
  return d.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function formatDate(t) {
  const d = toDate(t);
  if (!d) return '';
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
