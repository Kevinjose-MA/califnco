// Cart state, persisted per user in AsyncStorage.
//
// We store only { productId, qty } and look up live product data (price, stock,
// minDealerQty) from ProductsContext, so prices always match the user's role and
// the latest catalog. The server recalculates the total again at checkout anyway.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { useProducts } from '@/context/ProductsContext';
import { isDealer, maxQtyFor, minQtyFor, unitPriceFor } from '@/lib/format';

const CartContext = createContext(null);
const clamp = (n, min, max) => Math.min(max, Math.max(min, n));

export function CartProvider({ children }) {
  const { user, profile } = useAuth();
  const { byId } = useProducts();
  const [items, setItems] = useState([]); // [{ productId, qty }]
  const [hydrated, setHydrated] = useState(false);

  // A separate cart per user (and per role, since dealer quantities differ).
  const storageKey = user && profile ? `cart:${user.uid}:${profile.role}` : null;

  // Load the saved cart when the user changes.
  // Syncing with an external store (AsyncStorage): resetting first is intentional,
  // so the previous user's cart is never shown or saved under the new key.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHydrated(false);
    if (!storageKey) {
      setItems([]);
      return;
    }
    AsyncStorage.getItem(storageKey)
      .then((raw) => setItems(raw ? JSON.parse(raw) : []))
      .catch(() => setItems([]))
      .finally(() => setHydrated(true));
  }, [storageKey]);

  // Save on every change (after the initial load, so we don't overwrite it with []).
  useEffect(() => {
    if (storageKey && hydrated) AsyncStorage.setItem(storageKey, JSON.stringify(items)).catch(() => {});
  }, [items, storageKey, hydrated]);

  const add = useCallback(
    (product, qty) => {
      const min = minQtyFor(product, profile);
      const max = maxQtyFor(product, profile);
      setItems((prev) => {
        const existing = prev.find((i) => i.productId === product.id);
        if (existing) {
          return prev.map((i) =>
            i.productId === product.id ? { ...i, qty: clamp(i.qty + (qty || 1), min, max) } : i
          );
        }
        return [...prev, { productId: product.id, qty: clamp(qty || min, min, max) }];
      });
    },
    [profile]
  );

  const setQty = useCallback(
    (productId, qty) => {
      const product = byId[productId];
      if (!product) return;
      setItems((prev) =>
        prev.map((i) =>
          i.productId === productId
            ? { ...i, qty: clamp(qty, minQtyFor(product, profile), maxQtyFor(product, profile)) }
            : i
        )
      );
    },
    [byId, profile]
  );

  const remove = useCallback((productId) => setItems((prev) => prev.filter((i) => i.productId !== productId)), []);
  const clear = useCallback(() => setItems([]), []);

  // Join with live product data; drop items whose product disappeared.
  const lines = useMemo(
    () =>
      items
        .filter((i) => byId[i.productId])
        .map((i) => {
          const product = byId[i.productId];
          const unitPrice = unitPriceFor(product, profile);
          return { ...i, product, unitPrice, lineTotal: unitPrice * i.qty };
        }),
    [items, byId, profile]
  );

  const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);
  const count = lines.reduce((s, l) => s + l.qty, 0);
  // What the same cart would cost at retail, to show dealers their savings.
  const retailTotal = lines.reduce((s, l) => s + l.product.customerPrice * l.qty, 0);

  const value = useMemo(
    () => ({
      lines,
      count,
      subtotal,
      retailTotal,
      savings: isDealer(profile) ? retailTotal - subtotal : 0,
      isBulk: isDealer(profile),
      qtyOf: (productId) => items.find((i) => i.productId === productId)?.qty || 0,
      add,
      setQty,
      remove,
      clear,
    }),
    [lines, count, subtotal, retailTotal, profile, items, add, setQty, remove, clear]
  );
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
