// Real-time data shared by every admin page.
//
// One onSnapshot listener per collection, opened once after login. Firestore
// pushes changes over a websocket, so a new order placed on a phone appears
// here within about a second, without refreshing.
//
// New-order detection: the first snapshot delivers all existing orders as
// "added"; we skip that one and only toast + highlight orders added afterwards.
import { collection, limit, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { createContext, useContext, useEffect, useState } from 'react';
import { toast } from 'sonner';

import { db } from './firebase';
import { formatINR } from './format';

const LiveContext = createContext(null);

function beep() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    /* audio not allowed yet; the toast is enough */
  }
}

export function LiveDataProvider({ children }) {
  const [orders, setOrders] = useState(null);
  const [dealers, setDealers] = useState(null);
  const [tickets, setTickets] = useState(null);
  const [newIds, setNewIds] = useState(() => new Set());

  useEffect(() => {
    // Per-subscription flag (not a ref) so React StrictMode's double effect run
    // in development doesn't treat every existing order as new.
    let firstOrdersSnap = true;
    const unsubOrders = onSnapshot(
      query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(300)),
      (snap) => {
        if (!firstOrdersSnap) {
          const added = snap.docChanges().filter((c) => c.type === 'added');
          for (const c of added) {
            const o = c.doc.data();
            toast.success(`New order ${o.orderNumber}`, {
              description: `${o.userName || 'Customer'}${o.userRole === 'dealer' ? ' (dealer)' : ''} · ${formatINR(o.total)} · ${o.payment?.method === 'cod' ? 'COD' : 'Paid online'}`,
              duration: 8000,
            });
          }
          if (added.length) {
            beep();
            setNewIds((prev) => new Set([...prev, ...added.map((c) => c.doc.id)]));
          }
        }
        firstOrdersSnap = false;
        setOrders(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => toast.error(`Orders listener: ${err.code}`)
    );

    const unsubDealers = onSnapshot(
      query(collection(db, 'users'), where('role', '==', 'dealer')),
      (snap) => setDealers(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => toast.error(`Dealers listener: ${err.code}`)
    );

    const unsubTickets = onSnapshot(
      query(collection(db, 'serviceRequests'), orderBy('createdAt', 'desc'), limit(300)),
      (snap) => setTickets(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      (err) => toast.error(`Service listener: ${err.code}`)
    );

    return () => {
      unsubOrders();
      unsubDealers();
      unsubTickets();
    };
  }, []);

  return <LiveContext.Provider value={{ orders, dealers, tickets, newIds }}>{children}</LiveContext.Provider>;
}

export const useLive = () => useContext(LiveContext);
