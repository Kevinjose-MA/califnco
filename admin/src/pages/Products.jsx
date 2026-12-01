// Read-only catalog view (one-time fetch; products rarely change).
import { collection, getDocs } from 'firebase/firestore';
import { Package, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Card, Empty, inputClass, PageHeader, Spinner } from '../components/ui';
import { db } from '../lib/firebase';
import { formatINR } from '../lib/format';

export default function Products() {
  const [products, setProducts] = useState(null);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('all');

  useEffect(() => {
    getDocs(collection(db, 'products')).then((snap) =>
      setProducts(snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)))
    );
  }, []);

  const categories = useMemo(() => [...new Set((products || []).map((p) => p.category))], [products]);
  const list = (products || []).filter(
    (p) => (category === 'all' || p.category === category) && (!q.trim() || p.name.toLowerCase().includes(q.trim().toLowerCase()))
  );

  return (
    <>
      <PageHeader title="Products" subtitle={products ? `${products.length} products in the catalog` : 'Loading…'} />
      <Card className="mb-4 flex flex-wrap gap-3 p-3">
        <div className="relative min-w-56 flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className={`${inputClass} pl-9`} placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className={`${inputClass} w-auto`} value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c}>{c}</option>)}
        </select>
      </Card>

      <Card className="overflow-hidden">
        {!products ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : list.length === 0 ? (
          <Empty icon={Package} title="No products match" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Customer</th>
                  <th className="px-4 py-3 text-right">Dealer</th>
                  <th className="px-4 py-3 text-right">Min dealer qty</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {list.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2">
                      <div className="flex items-center gap-3">
                        <img src={p.imageUrl?.replace('/upload/', '/upload/w_96,q_auto,f_auto/')} alt="" className="h-10 w-10 rounded object-contain" loading="lazy" />
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-slate-500">{p.brand}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-2 text-slate-600">{p.category}</td>
                    <td className="px-4 py-2 text-right">{formatINR(p.customerPrice)}</td>
                    <td className="px-4 py-2 text-right font-semibold text-green-700">{formatINR(p.dealerPrice)}</td>
                    <td className="px-4 py-2 text-right">{p.minDealerQty}</td>
                    <td className={`px-4 py-2 text-right font-semibold ${p.stock < 15 ? 'text-amber-600' : ''}`}>{p.stock}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
