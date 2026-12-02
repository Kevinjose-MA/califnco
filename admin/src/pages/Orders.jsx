// Live orders table (onSnapshot via LiveData). New orders appear at the top,
// highlighted, with a toast. Clicking a row opens the detail drawer where the
// admin changes the status; that writes to Firestore and asks /api to notify
// the customer.
import { arrayUnion, doc, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore';
import { Building2, MapPin, Phone, Search, ShoppingCart } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button, Card, Drawer, Empty, inputClass, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { notifyOrderStatus } from '../lib/api';
import { db } from '../lib/firebase';
import { formatDateTime, formatINR, labelOf, ORDER_STATUSES, timeAgo } from '../lib/format';
import { useLive } from '../lib/LiveData';

export default function Orders() {
  const { orders, newIds } = useLive();
  const [status, setStatus] = useState('all');
  const [payment, setPayment] = useState('all');
  const [role, setRole] = useState('all');
  const [q, setQ] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  const filtered = useMemo(() => {
    if (!orders) return [];
    const term = q.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (status === 'all' || o.status === status) &&
        (payment === 'all' || o.payment?.method === payment) &&
        (role === 'all' || o.userRole === role) &&
        (!term || `${o.orderNumber} ${o.userName} ${o.userEmail} ${o.userPhone} ${o.businessName || ''}`.toLowerCase().includes(term))
    );
  }, [orders, status, payment, role, q]);

  // Always show the latest data for the open order (it may change live).
  const selected = orders?.find((o) => o.id === selectedId) || null;

  return (
    <>
      <PageHeader
        title="Orders"
        subtitle="Live: new orders appear here automatically."
        right={
          <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1 text-xs font-semibold text-green-700">
            <span className="h-2 w-2 animate-pulse rounded-full bg-green-500" /> Live
          </span>
        }
      />

      <Card className="mb-4 flex flex-wrap items-center gap-3 p-3">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className={`${inputClass} pl-9`} placeholder="Search order #, name, phone, email" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select value={status} onChange={setStatus} options={['all', ...ORDER_STATUSES]} label="Status" />
        <Select value={payment} onChange={setPayment} options={['all', 'razorpay', 'cod']} label="Payment" />
        <Select value={role} onChange={setRole} options={['all', 'customer', 'dealer']} label="Customer type" />
      </Card>

      <Card className="overflow-hidden">
        {!orders ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : filtered.length === 0 ? (
          <Empty icon={ShoppingCart} title={orders.length ? 'No orders match these filters' : 'No orders yet'} text="Orders placed from the mobile app show up here instantly." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((o) => (
                  <tr
                    key={o.id}
                    onClick={() => setSelectedId(o.id)}
                    className={`cursor-pointer hover:bg-slate-50 ${newIds.has(o.id) ? 'row-new' : ''}`}>
                    <td className="px-4 py-3">
                      <p className="font-semibold">{o.orderNumber}</p>
                      <p className="text-xs text-slate-500">{timeAgo(o.createdAt)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium">{o.userName}</p>
                      <p className="text-xs text-slate-500">
                        {o.userRole === 'dealer' ? <span className="font-semibold text-green-700">Dealer · {o.businessName}</span> : o.userPhone}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {o.items?.reduce((s, i) => s + i.qty, 0)} units{o.isBulk ? ' · bulk' : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatINR(o.total)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <span className="text-xs text-slate-500">{o.payment?.method === 'cod' ? 'COD' : 'Razorpay'}</span>
                        <StatusBadge status={o.payment?.status} />
                      </div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelectedId(null)} title={selected ? `Order ${selected.orderNumber}` : ''}>
        {selected && <OrderDetail key={selected.id} order={selected} />}
      </Drawer>
    </>
  );
}

function Select({ value, onChange, options, label }) {
  return (
    <select aria-label={label} className={`${inputClass} w-auto`} value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map((o) => (
        <option key={o} value={o}>{o === 'all' ? `All ${label.toLowerCase()}` : labelOf(o === 'cod' ? 'COD' : o)}</option>
      ))}
    </select>
  );
}

function OrderDetail({ order }) {
  const [next, setNext] = useState(order.status);
  const [saving, setSaving] = useState(false);
  const a = order.address || {};

  const isFinal = order.status === 'cancelled';

  const save = async () => {
    if (next === order.status) return;
    if (
      next === 'cancelled' &&
      !window.confirm(
        `Cancel ${order.orderNumber}? Stock will be returned${order.payment?.status === 'paid' ? ' and the Razorpay payment refunded' : ''}. This can't be undone.`
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      const update = {
        status: next,
        // Timestamp.now(), not serverTimestamp(): server timestamps aren't allowed inside arrays.
        statusHistory: arrayUnion({ status: next, at: Timestamp.now() }),
      };
      // Cash collected on delivery.
      if (next === 'delivered' && order.payment?.method === 'cod') update['payment.status'] = 'paid';
      if (next === 'cancelled') Object.assign(update, { cancelledBy: 'admin', cancelledAt: serverTimestamp() });
      await updateDoc(doc(db, 'orders', order.id), update);
      toast.success(`${order.orderNumber} marked ${labelOf(next)}`);

      // Notifications must never block the status change itself.
      notifyOrderStatus(order.id)
        .then((r) => {
          const parts = ['push', 'email', 'sms'].map((c) => `${c}: ${String(r[c] || 'n/a').split(' (')[0]}`);
          if (r.cancellation) {
            parts.unshift(`stock ${r.cancellation.restocked ? 'returned' : 'unchanged'}`, `refund: ${String(r.cancellation.refund).split(' (')[0]}`);
          }
          const anyFailed = parts.some((p) => p.includes('failed'));
          (anyFailed ? toast.warning : toast.info)('Customer notification', { description: parts.join(' · ') });
        })
        .catch((e) => toast.warning(`Status saved, but notifying the customer failed: ${e.message}`));
    } catch (e) {
      toast.error(`Could not update: ${e.code || e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={order.status} />
        <StatusBadge status={order.payment?.status} />
        {order.isBulk && <span className="rounded-full bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700 ring-1 ring-green-200">Bulk</span>}
        <span className="text-slate-500">{formatDateTime(order.createdAt)}</span>
      </div>

      <section className="rounded-xl bg-slate-50 p-4">
        <label className="mb-2 block font-semibold" htmlFor="status">Update status</label>
        <div className="flex gap-2">
          <select id="status" className={inputClass} value={next} onChange={(e) => setNext(e.target.value)} disabled={isFinal}>
            {ORDER_STATUSES.map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}
          </select>
          <Button onClick={save} disabled={isFinal || saving || next === order.status}>{saving ? 'Saving…' : 'Save'}</Button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {isFinal
            ? `Cancelled by ${order.cancelledBy === 'customer' ? 'the customer (in the app)' : 'admin'}${order.cancelledAt ? ` on ${formatDateTime(order.cancelledAt)}` : ''}. Final: stock was returned and online payments refunded.`
            : 'The customer sees the change instantly in the app and gets a notification.'}
        </p>
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Customer</h3>
        <p className="font-medium">{order.userName}</p>
        {order.userRole === 'dealer' && <p className="flex items-center gap-1 text-green-700"><Building2 size={14} /> {order.businessName}</p>}
        <p className="text-slate-500">{order.userEmail}</p>
        <p className="flex items-center gap-1 text-slate-500"><Phone size={14} /> {order.userPhone}</p>
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Items</h3>
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {order.items?.map((it) => (
            <li key={it.productId} className="flex items-center gap-3 p-3">
              {it.imageUrl && <img src={it.imageUrl.replace('/upload/', '/upload/w_96,q_auto,f_auto/')} alt="" className="h-12 w-12 rounded object-contain" />}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{it.name}</p>
                <p className="text-xs text-slate-500">{it.qty} × {formatINR(it.unitPrice)}</p>
              </div>
              <span className="font-semibold">{formatINR(it.qty * it.unitPrice)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex justify-between text-base font-bold">
          <span>Total</span>
          <span>{formatINR(order.total)}</span>
        </div>
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Payment</h3>
        <p>{order.payment?.method === 'cod' ? 'Cash on delivery' : 'Razorpay (online)'}</p>
        {order.payment?.razorpayPaymentId && <p className="font-mono text-xs text-slate-500">{order.payment.razorpayPaymentId}</p>}
        {order.payment?.razorpayOrderId && <p className="font-mono text-xs text-slate-500">{order.payment.razorpayOrderId}</p>}
        {order.payment?.refundId && (
          <div className="mt-2 rounded-lg bg-slate-50 p-3">
            <p className="font-semibold">Refunded {formatINR(order.payment.refundAmount ?? order.total)}</p>
            <p className="font-mono text-xs text-slate-500">{order.payment.refundId}</p>
            {order.payment.refundedAt && <p className="text-xs text-slate-500">{formatDateTime(order.payment.refundedAt)}</p>}
          </div>
        )}
        {order.payment?.refundError && order.payment?.status === 'paid' && (
          <p className="mt-2 rounded-lg bg-red-50 p-3 text-xs text-red-700">Refund failed: {order.payment.refundError}. Refund it from the Razorpay dashboard.</p>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">Delivery address</h3>
        <p className="flex gap-1 text-slate-600"><MapPin size={14} className="mt-0.5 shrink-0" /> {a.line}, {a.city}, {a.state} {a.pincode}</p>
        {a.lat && a.lng && (
          <a className="text-xs font-semibold text-brand-500 hover:underline" href={`https://www.openstreetmap.org/?mlat=${a.lat}&mlon=${a.lng}#map=17/${a.lat}/${a.lng}`} target="_blank" rel="noreferrer">
            Open in map
          </a>
        )}
      </section>

      <section>
        <h3 className="mb-2 font-semibold">History</h3>
        <ol className="space-y-2 border-l-2 border-slate-200 pl-4">
          {[...(order.statusHistory || [])].reverse().map((h, i) => (
            <li key={i}>
              <StatusBadge status={h.status} /> <span className="text-xs text-slate-500">{formatDateTime(h.at)}</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
