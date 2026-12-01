const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatINR = (n) => inr.format(Math.round(Number(n) || 0));

export const toDate = (t) => (t?.toDate ? t.toDate() : t instanceof Date ? t : null);

export const formatDateTime = (t) =>
  toDate(t)?.toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) ?? '—';

export const formatDate = (t) =>
  toDate(t)?.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) ?? '—';

/** "3 min ago" style relative time for the live orders table. */
export function timeAgo(t) {
  const d = toDate(t);
  if (!d) return 'just now';
  const s = Math.max(0, (Date.now() - d.getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return formatDate(d);
}

export const ORDER_STATUSES = ['placed', 'confirmed', 'shipped', 'delivered', 'cancelled'];
export const SERVICE_STATUSES = ['open', 'assigned', 'in_progress', 'resolved', 'closed'];

export const STATUS_STYLES = {
  placed: 'bg-blue-50 text-blue-700 ring-blue-200',
  confirmed: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  shipped: 'bg-amber-50 text-amber-700 ring-amber-200',
  delivered: 'bg-green-50 text-green-700 ring-green-200',
  cancelled: 'bg-red-50 text-red-700 ring-red-200',
  open: 'bg-blue-50 text-blue-700 ring-blue-200',
  assigned: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  resolved: 'bg-green-50 text-green-700 ring-green-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
  paid: 'bg-green-50 text-green-700 ring-green-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  failed: 'bg-red-50 text-red-700 ring-red-200',
  refunded: 'bg-slate-100 text-slate-700 ring-slate-300',
  approved: 'bg-green-50 text-green-700 ring-green-200',
  rejected: 'bg-red-50 text-red-700 ring-red-200',
};

export const labelOf = (s) => (s || '').replace('_', ' ').replace(/^./, (c) => c.toUpperCase());
