// Service tickets booked from the app (installation, repair, filter
// replacement, AMC). Admin assigns a technician, moves the status and adds notes.
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Calendar, MapPin, Phone, Wrench } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';

import { Button, Card, Drawer, Empty, inputClass, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { db } from '../lib/firebase';
import { formatDateTime, labelOf, SERVICE_STATUSES } from '../lib/format';
import { useLive } from '../lib/LiveData';

export default function ServiceDesk() {
  const { tickets } = useLive();
  const [filter, setFilter] = useState('active');
  const [selectedId, setSelectedId] = useState(null);

  const list = useMemo(() => {
    if (!tickets) return [];
    if (filter === 'active') return tickets.filter((t) => ['open', 'assigned', 'in_progress'].includes(t.status));
    if (filter === 'all') return tickets;
    return tickets.filter((t) => t.status === filter);
  }, [tickets, filter]);

  const selected = tickets?.find((t) => t.id === selectedId) || null;

  return (
    <>
      <PageHeader
        title="Service desk"
        subtitle="Live list of service bookings from the app."
        right={
          <select className={`${inputClass} w-auto`} value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter">
            <option value="active">Active (open, assigned, in progress)</option>
            <option value="all">All tickets</option>
            {SERVICE_STATUSES.map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}
          </select>
        }
      />

      {!tickets ? (
        <div className="flex justify-center py-20"><Spinner /></div>
      ) : list.length === 0 ? (
        <Card><Empty icon={Wrench} title="No tickets here" text="Service bookings made in the app will appear here instantly." /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((t) => (
            <button key={t.id} onClick={() => setSelectedId(t.id)} className="text-left">
              <Card className="flex h-full flex-col gap-2 p-5 transition hover:shadow-md">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold">{t.type}</p>
                    <p className="text-sm text-slate-600">{t.productName || 'General'}</p>
                  </div>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-sm font-medium">{t.userName}</p>
                <p className="flex items-center gap-1.5 text-sm text-slate-500"><Calendar size={14} /> {t.preferredDate} · {t.slot}</p>
                <p className="flex items-center gap-1.5 text-sm text-slate-500"><MapPin size={14} /> {t.address?.city || '—'}</p>
                <p className="mt-auto pt-2 text-xs text-slate-500">
                  {t.technicianName ? `Technician: ${t.technicianName}` : 'Not assigned yet'} · {formatDateTime(t.createdAt)}
                </p>
              </Card>
            </button>
          ))}
        </div>
      )}

      <Drawer open={!!selected} onClose={() => setSelectedId(null)} title={selected ? `${selected.type} ticket` : ''}>
        {selected && <TicketEditor key={selected.id} ticket={selected} />}
      </Drawer>
    </>
  );
}

function TicketEditor({ ticket }) {
  const [status, setStatus] = useState(ticket.status);
  const [technicianName, setTechnician] = useState(ticket.technicianName || '');
  const [adminNotes, setNotes] = useState(ticket.adminNotes || '');
  const [saving, setSaving] = useState(false);
  const a = ticket.address || {};

  const save = async () => {
    setSaving(true);
    try {
      // Assigning a technician to an open ticket moves it to "assigned" automatically.
      const nextStatus = status === 'open' && technicianName.trim() ? 'assigned' : status;
      await updateDoc(doc(db, 'serviceRequests', ticket.id), {
        status: nextStatus,
        technicianName: technicianName.trim(),
        adminNotes: adminNotes.trim(),
        updatedAt: serverTimestamp(),
      });
      setStatus(nextStatus);
      toast.success('Ticket updated');
    } catch (e) {
      toast.error(`Could not update: ${e.code || e.message}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 text-sm">
      <section className="space-y-1">
        <div className="flex items-center gap-2"><StatusBadge status={ticket.status} /><span className="text-slate-500">{formatDateTime(ticket.createdAt)}</span></div>
        <p className="pt-2 text-base font-semibold">{ticket.userName}</p>
        <p className="flex items-center gap-1 text-slate-600"><Phone size={14} /> {ticket.phone}</p>
        <p className="flex gap-1 text-slate-600"><MapPin size={14} className="mt-0.5 shrink-0" /> {[a.line, a.city, a.state, a.pincode].filter(Boolean).join(', ') || '—'}</p>
      </section>

      <section className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4">
        <Info label="Service" value={ticket.type} />
        <Info label="Product" value={ticket.productName || '—'} />
        <Info label="Preferred date" value={ticket.preferredDate} />
        <Info label="Slot" value={ticket.slot} />
        {ticket.notes && <div className="col-span-2"><Info label="Customer notes" value={ticket.notes} /></div>}
      </section>

      <section className="space-y-3">
        <div>
          <label className="mb-1 block font-semibold" htmlFor="tech">Technician</label>
          <input id="tech" className={inputClass} placeholder="e.g. Ravi Kumar" value={technicianName} onChange={(e) => setTechnician(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block font-semibold" htmlFor="tstatus">Status</label>
          <select id="tstatus" className={inputClass} value={status} onChange={(e) => setStatus(e.target.value)}>
            {SERVICE_STATUSES.map((s) => <option key={s} value={s}>{labelOf(s)}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1 block font-semibold" htmlFor="notes">Admin notes</label>
          <textarea id="notes" rows={4} className={inputClass} placeholder="Visible to the customer in the app" value={adminNotes} onChange={(e) => setNotes(e.target.value)} />
        </div>
        <Button onClick={save} disabled={saving} className="w-full">{saving ? 'Saving…' : 'Save changes'}</Button>
      </section>
    </div>
  );
}

function Info({ label, value }) {
  return (
    <div>
      <p className="text-xs text-slate-500">{label}</p>
      <p className="font-medium">{value || '—'}</p>
    </div>
  );
}
