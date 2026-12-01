import { Clock, IndianRupee, ShoppingCart, UserCheck, Wrench } from 'lucide-react';
import { Link } from 'react-router';

import { Card, Empty, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { formatINR, timeAgo, toDate } from '../lib/format';
import { useLive } from '../lib/LiveData';

export default function Dashboard() {
  const { orders, dealers, tickets, newIds } = useLive();
  if (!orders || !dealers || !tickets) return <div className="flex justify-center py-20"><Spinner /></div>;

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const today = orders.filter((o) => (toDate(o.createdAt) ?? new Date()) >= startOfToday);
  const revenueToday = today.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + (o.total || 0), 0);
  const pendingDealers = dealers.filter((d) => d.dealerStatus === 'pending').length;
  const openTickets = tickets.filter((t) => ['open', 'assigned', 'in_progress'].includes(t.status)).length;
  const toProcess = orders.filter((o) => o.status === 'placed').length;

  // Last 7 days revenue for a tiny bar chart
  const days = [...Array(7)].map((_, i) => {
    const d = new Date(startOfToday);
    d.setDate(d.getDate() - (6 - i));
    return d;
  });
  const perDay = days.map((d) => {
    const next = new Date(d);
    next.setDate(next.getDate() + 1);
    const total = orders
      .filter((o) => o.status !== 'cancelled')
      .filter((o) => {
        const t = toDate(o.createdAt) ?? new Date();
        return t >= d && t < next;
      })
      .reduce((s, o) => s + (o.total || 0), 0);
    return { label: d.toLocaleDateString('en-IN', { weekday: 'short' }), total };
  });
  const max = Math.max(1, ...perDay.map((d) => d.total));

  const stats = [
    { label: 'Orders today', value: today.length, icon: ShoppingCart, to: '/orders', tone: 'text-brand-500 bg-brand-50' },
    { label: 'Revenue today', value: formatINR(revenueToday), icon: IndianRupee, to: '/orders', tone: 'text-green-600 bg-green-50' },
    { label: 'Pending dealers', value: pendingDealers, icon: UserCheck, to: '/dealers', tone: 'text-amber-600 bg-amber-50' },
    { label: 'Open service tickets', value: openTickets, icon: Wrench, to: '/service', tone: 'text-indigo-600 bg-indigo-50' },
  ];

  return (
    <>
      <PageHeader title="Dashboard" subtitle="Live overview. Numbers update in real time." />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, to, tone }) => (
          <Link key={label} to={to}>
            <Card className="flex items-center gap-4 p-5 transition hover:shadow-md">
              <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${tone}`}>
                <Icon size={22} />
              </div>
              <div>
                <p className="text-sm text-slate-500">{label}</p>
                <p className="text-2xl font-bold">{value}</p>
              </div>
            </Card>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-1">
          <h2 className="font-semibold">Revenue, last 7 days</h2>
          <div className="mt-4 flex h-40 items-end gap-2">
            {perDay.map((d) => (
              <div key={d.label} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-t bg-brand-500/80" style={{ height: `${(d.total / max) * 100}%`, minHeight: d.total ? 4 : 1 }} title={formatINR(d.total)} />
                <span className="text-xs text-slate-500">{d.label}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-sm text-slate-500">
            {toProcess} order{toProcess === 1 ? '' : 's'} waiting to be confirmed
          </p>
        </Card>

        <Card className="lg:col-span-2">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="font-semibold">Latest orders</h2>
            <Link to="/orders" className="text-sm font-semibold text-brand-500 hover:underline">View all</Link>
          </div>
          {orders.length === 0 ? (
            <Empty icon={ShoppingCart} title="No orders yet" text="Orders placed in the app will appear here instantly." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {orders.slice(0, 6).map((o) => (
                <li key={o.id} className={`flex items-center gap-4 px-5 py-3 ${newIds.has(o.id) ? 'row-new' : ''}`}>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{o.orderNumber} <span className="font-normal text-slate-500">· {o.userName}</span></p>
                    <p className="flex items-center gap-1 text-xs text-slate-500"><Clock size={12} /> {timeAgo(o.createdAt)}</p>
                  </div>
                  <span className="font-semibold">{formatINR(o.total)}</span>
                  <StatusBadge status={o.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
