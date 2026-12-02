'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import { AdjustModal, BatchesModal, ProductModal, RestockModal } from '@/components/StockModals';
import { api } from '@/lib/api';
import { daysUntil, money, qty, shortDate } from '@/lib/format';
import { Category, Product, Summary } from '@/lib/types';

type Dialog =
  | { kind: 'product'; product?: Product }
  | { kind: 'restock'; product: Product }
  | { kind: 'adjust'; product: Product }
  | { kind: 'batches'; product: Product }
  | null;

type SortKey = 'name' | 'stock' | 'cost' | 'price' | 'expiry';

// Vencimiento más próximo entre los lotes (los lotes sin fecha no cuentan)
const nearestExpiry = (p: Product) => p.batches.find((b) => b.expiresAt)?.expiresAt ?? null;

function ExpiryCell({ p, limit, onBatches }: { p: Product; limit: number; onBatches: () => void }) {
  if (p.batches.length === 0) return <span className="muted">—</span>;
  const dated = p.batches.filter((b) => b.expiresAt);
  const undated = p.batches.filter((b) => !b.expiresAt);
  const shown = dated.slice(0, 3);
  return (
    <div className="expiry">
      {shown.map((b) => {
        const d = daysUntil(b.expiresAt!);
        const text = `${shortDate(b.expiresAt!)} · ${qty(b.quantity, p.unit)}`;
        return (
          <div key={b.id} className="batch">
            {d < 0 ? (
              <span className="badge red">Vencido {text}</span>
            ) : d <= limit ? (
              <span className="badge amber">{d === 0 ? 'Vence hoy' : `En ${d} d`} · {text}</span>
            ) : (
              <span>{text}</span>
            )}
          </div>
        );
      })}
      {dated.length > shown.length && <div className="muted batch">+{dated.length - shown.length} lotes más</div>}
      {undated.length > 0 && dated.length > 0 && (
        <div className="muted batch">Sin fecha · {qty(undated.reduce((a, b) => a + b.quantity, 0), p.unit)}</div>
      )}
      {dated.length === 0 && <span className="muted">Sin fecha</span>}
      <button className="link small" onClick={onBatches}>Lotes</button>
    </div>
  );
}

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [low, setLow] = useState(false);
  const [expiring, setExpiring] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'name', dir: 1 });
  const [dialog, setDialog] = useState<Dialog>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const qs = new URLSearchParams();
    if (search) qs.set('search', search);
    if (categoryId) qs.set('categoryId', categoryId);
    if (low) qs.set('lowStock', 'true');
    if (expiring) qs.set('expiring', 'true');
    try {
      const [p, s] = await Promise.all([api<Product[]>(`/products?${qs}`), api<Summary>('/products/summary')]);
      setProducts(p);
      setSummary(s);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [search, categoryId, low, expiring]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    api<Category[]>('/categories').then(setCategories).catch(() => {});
  }, []);

  const sorted = useMemo(() => {
    const byName = (a: Product, b: Product) => a.name.localeCompare(b.name, 'es');
    return [...products].sort((a, b) => {
      if (sort.key === 'name') return byName(a, b) * sort.dir;
      if (sort.key === 'expiry') {
        const x = nearestExpiry(a);
        const y = nearestExpiry(b);
        if (x === y) return byName(a, b);
        if (x === null) return 1; // los que no vencen van siempre al final
        if (y === null) return -1;
        return (x < y ? -1 : 1) * sort.dir;
      }
      const field = { stock: 'stock', cost: 'costPrice', price: 'salePrice' }[sort.key] as 'stock' | 'costPrice' | 'salePrice';
      return (a[field] - b[field]) * sort.dir || byName(a, b);
    });
  }, [products, sort]);

  const toggleSort = (key: SortKey) => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: 1 }));

  const SortTh = ({ k, label, num }: { k: SortKey; label: string; num?: boolean }) => (
    <th className={num ? 'num' : ''} aria-sort={sort.key === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="sort" onClick={() => toggleSort(k)}>
        {label}
        <span className={sort.key === k ? '' : 'muted'} aria-hidden="true">{sort.key === k ? (sort.dir === 1 ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  );

  const done = () => {
    setDialog(null);
    load();
  };

  return (
    <Shell>
      <div className="stats">
        <div className="stat"><span>Stock a precio de costo</span><strong>{summary ? money(summary.costValue) : '—'}</strong></div>
        <div className="stat"><span>Stock a precio de venta</span><strong>{summary ? money(summary.saleValue) : '—'}</strong></div>
        <button className={`stat ${low ? 'on' : ''}`} onClick={() => setLow(!low)}>
          <span>Con stock bajo</span><strong>{summary?.lowStock ?? '—'}</strong>
        </button>
        <button className={`stat ${expiring ? 'on' : ''}`} onClick={() => setExpiring(!expiring)}>
          <span>Con lotes vencidos o por vencer ({summary?.expiringDays ?? 7} días)</span><strong>{summary?.expiring ?? '—'}</strong>
        </button>
      </div>

      <div className="toolbar">
        <input type="search" placeholder="Buscar producto o categoría…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          <option value="">Todas las categorías</option>
          <option value="none">Sin categoría</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <button className="primary" onClick={() => setDialog({ kind: 'product' })}>+ Producto</button>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <SortTh k="name" label="Producto" />
              <SortTh k="stock" label="Stock" />
              <SortTh k="cost" label="Costo" num />
              <SortTh k="price" label="Precio" num />
              <SortTh k="expiry" label="Vencimiento" />
              <th />
            </tr>
          </thead>
          <tbody>
            {sorted.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.name}
                  {p.categories.length > 0 && <small className="muted block">{p.categories.map((c) => c.name).join(' · ')}</small>}
                </td>
                <td>
                  {qty(p.stock, p.unit)}{' '}
                  {p.stock <= 0 ? <span className="badge red">Sin stock</span> : p.stock <= p.lowStockThreshold && <span className="badge amber">Stock bajo</span>}
                </td>
                <td className="num">{money(p.costPrice)}</td>
                <td className="num">{money(p.salePrice)}</td>
                <td><ExpiryCell p={p} limit={summary?.expiringDays ?? 7} onBatches={() => setDialog({ kind: 'batches', product: p })} /></td>
                <td>
                  <div className="row-actions">
                    <button onClick={() => setDialog({ kind: 'restock', product: p })}>Ingreso</button>
                    <button onClick={() => setDialog({ kind: 'adjust', product: p })}>Ajustar</button>
                    <button onClick={() => setDialog({ kind: 'product', product: p })}>Editar</button>
                  </div>
                </td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  {search || categoryId || low || expiring ? 'No hay productos con esos filtros.' : 'Todavía no cargaste productos. Tocá "+ Producto" para empezar.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {dialog?.kind === 'product' && (
        <ProductModal product={dialog.product} categories={categories} onClose={() => setDialog(null)} onSaved={done} />
      )}
      {dialog?.kind === 'restock' && <RestockModal product={dialog.product} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.kind === 'adjust' && <AdjustModal product={dialog.product} onClose={() => setDialog(null)} onSaved={done} />}
      {dialog?.kind === 'batches' && <BatchesModal product={dialog.product} onClose={() => setDialog(null)} onSaved={done} />}
    </Shell>
  );
}
