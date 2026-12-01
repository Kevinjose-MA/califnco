// Dealer applications. Approving sets users/{uid}.dealerStatus = 'approved';
// the dealer's app listens to that doc and unlocks wholesale prices instantly.
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Check, Mail, Phone, Users, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

import { Button, Card, Empty, PageHeader, Spinner, StatusBadge } from '../components/ui';
import { db } from '../lib/firebase';
import { formatDate, labelOf, toDate } from '../lib/format';
import { useLive } from '../lib/LiveData';

const TABS = ['pending', 'approved', 'rejected'];

export default function Dealers() {
  const { dealers } = useLive();
  const [tab, setTab] = useState('pending');
  const [busyId, setBusyId] = useState(null);

  const setStatus = async (dealer, dealerStatus) => {
    setBusyId(dealer.id);
    try {
      await updateDoc(doc(db, 'users', dealer.id), { dealerStatus, dealerReviewedAt: serverTimestamp() });
      toast.success(`${dealer.businessName || dealer.name} ${dealerStatus}`);
    } catch (e) {
      toast.error(`Could not update: ${e.code || e.message}`);
    } finally {
      setBusyId(null);
    }
  };

  if (!dealers) return <div className="flex justify-center py-20"><Spinner /></div>;
  const list = dealers
    .filter((d) => (d.dealerStatus || 'pending') === tab)
    .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0));

  return (
    <>
      <PageHeader title="Dealers" subtitle="Approve dealers to unlock wholesale prices in their app." />

      <div className="mb-4 inline-flex rounded-lg border border-slate-200 bg-white p-1">
        {TABS.map((t) => {
          const count = dealers.filter((d) => (d.dealerStatus || 'pending') === t).length;
          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-md px-4 py-1.5 text-sm font-semibold ${tab === t ? 'bg-brand-500 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
              {labelOf(t)} <span className="opacity-70">({count})</span>
            </button>
          );
        })}
      </div>

      {list.length === 0 ? (
        <Card><Empty icon={Users} title={`No ${tab} dealers`} text={tab === 'pending' ? 'New dealer sign-ups from the app will appear here.' : undefined} /></Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map((d) => (
            <Card key={d.id} className="flex flex-col gap-3 p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-base font-bold">{d.businessName || '—'}</p>
                  <p className="text-sm text-slate-600">{d.name}</p>
                </div>
                <StatusBadge status={d.dealerStatus || 'pending'} />
              </div>
              <div className="space-y-1 text-sm text-slate-600">
                <p className="flex items-center gap-2"><Mail size={14} /> {d.email}</p>
                <p className="flex items-center gap-2"><Phone size={14} /> {d.phone}</p>
                <p className="text-xs text-slate-500">GSTIN: {d.gstin || 'not provided'} · Applied {formatDate(d.createdAt)}</p>
              </div>
              <div className="mt-auto flex gap-2 pt-2">
                {d.dealerStatus !== 'approved' && (
                  <Button variant="success" className="flex-1" disabled={busyId === d.id} onClick={() => setStatus(d, 'approved')}>
                    <Check size={16} /> Approve
                  </Button>
                )}
                {d.dealerStatus !== 'rejected' && (
                  <Button variant="danger" className="flex-1" disabled={busyId === d.id} onClick={() => setStatus(d, 'rejected')}>
                    <X size={16} /> Reject
                  </Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
