// Loads the active catalog once per session (55 small docs) and shares it.
// Screens filter/search in memory, which keeps the UI instant and avoids
// needing composite Firestore indexes.
import { collection, getDocs, query, where } from 'firebase/firestore';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { useAuth } from '@/context/AuthContext';
import { db } from '@/lib/firebase';

const ProductsContext = createContext(null);

export function ProductsProvider({ children }) {
  const { user } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const snap = await getDocs(query(collection(db, 'products'), where('active', '==', true)));
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
      setProducts(list);
    } catch (e) {
      setError(e.code === 'permission-denied' ? 'Please sign in to view products.' : 'Could not load products. Pull to retry.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Products are only readable when signed in (security rules), so load after login.
  useEffect(() => {
    if (user) {
      // Intentional: show skeletons while (re)loading from Firestore for this user.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLoading(true);
      load();
    } else {
      setProducts([]);
    }
  }, [user, load]);

  const byId = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);

  const value = useMemo(
    () => ({ products, byId, loading, error, reload: load }),
    [products, byId, loading, error, load]
  );
  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export const useProducts = () => useContext(ProductsContext);
