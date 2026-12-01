import { Droplets, LayoutDashboard, LogOut, Menu, Package, ShoppingCart, Users, Wrench } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router';

import { useAuth } from '../lib/AuthContext';
import { useLive } from '../lib/LiveData';

export default function Layout() {
  const { admin, logout } = useAuth();
  const { orders, dealers, tickets } = useLive();
  const [open, setOpen] = useState(false);

  const pendingDealers = dealers?.filter((d) => d.dealerStatus === 'pending').length || 0;
  const openTickets = tickets?.filter((t) => ['open', 'assigned', 'in_progress'].includes(t.status)).length || 0;
  const newOrders = orders?.filter((o) => o.status === 'placed').length || 0;

  const links = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/orders', label: 'Orders', icon: ShoppingCart, count: newOrders },
    { to: '/dealers', label: 'Dealers', icon: Users, count: pendingDealers },
    { to: '/service', label: 'Service desk', icon: Wrench, count: openTickets },
    { to: '/products', label: 'Products', icon: Package },
  ];

  const nav = (
    <nav className="flex flex-col gap-1">
      {links.map(({ to, label, icon: Icon, end, count }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
              isActive ? 'bg-brand-50 text-brand-600' : 'text-slate-600 hover:bg-slate-100'
            }`
          }>
          <Icon size={18} />
          <span className="flex-1">{label}</span>
          {count > 0 && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-bold text-white">{count}</span>}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen">
      {/* Sidebar (desktop) */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
        <Brand />
        <div className="mt-6 flex-1">{nav}</div>
        <Footer email={admin.email} onLogout={logout} />
      </aside>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/30" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-64 flex-col bg-white p-4">
            <Brand />
            <div className="mt-6 flex-1">{nav}</div>
            <Footer email={admin.email} onLogout={logout} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button onClick={() => setOpen(true)} className="rounded-lg p-1.5 hover:bg-slate-100" aria-label="Menu">
            <Menu size={20} />
          </button>
          <Brand />
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-2">
      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white">
        <Droplets size={20} />
      </div>
      <div>
        <p className="font-bold leading-tight">AquaPure</p>
        <p className="text-xs text-slate-500">Admin</p>
      </div>
    </div>
  );
}

function Footer({ email, onLogout }) {
  return (
    <div className="border-t border-slate-200 pt-4">
      <p className="mb-2 truncate text-xs text-slate-500">{email}</p>
      <button onClick={onLogout} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
        <LogOut size={16} /> Log out
      </button>
    </div>
  );
}
