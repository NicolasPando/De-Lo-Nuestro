'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { AdjustModal, ProductModal, RestockModal } from '@/components/StockModals';
import { api } from '@/lib/api';
import { daysUntil, money, qty, shortDate } from '@/lib/format';
import { Category, Product, Summary } from '@/lib/types';

type Dialog =
  | { kind: 'product'; product?: Product }
  | { kind: 'restock'; product: Product }
  | { kind: 'adjust'; product: Product }
  | null;

function ExpiryCell({ date, limit }: { date: string | null; limit: number }) {
  if (!date) return <span className="muted">—</span>;
  const d = daysUntil(date);
  if (d < 0) return <span className="badge red">Vencido {shortDate(date)}</span>;
  if (d <= limit) return <span className="badge amber">{d === 0 ? 'Vence hoy' : `Vence en ${d} d`} · {shortDate(date)}</span>;
  return <span>{shortDate(date)}</span>;
}

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [low, setLow] = useState(false);
  const [expiring, setExpiring] = useState(false);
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
          <span>Vencidos o por vencer ({summary?.expiringDays ?? 7} días)</span><strong>{summary?.expiring ?? '—'}</strong>
        </button>
      </div>

      <div className="toolbar">
        <input type="search" placeholder="Buscar producto…" value={search} onChange={(e) => setSearch(e.target.value)} />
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
              <th>Producto</th>
              <th>Stock</th>
              <th className="num">Costo</th>
              <th className="num">Precio</th>
              <th>Vencimiento</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  {p.name}
                  {p.category && <small className="muted block">{p.category.name}</small>}
                </td>
                <td>
                  {qty(p.stock, p.unit)}{' '}
                  {p.stock <= 0 ? <span className="badge red">Sin stock</span> : p.stock <= p.lowStockThreshold && <span className="badge amber">Stock bajo</span>}
                </td>
                <td className="num">{money(p.costPrice)}</td>
                <td className="num">{money(p.salePrice)}</td>
                <td><ExpiryCell date={p.expiresAt} limit={summary?.expiringDays ?? 7} /></td>
                <td className="row-actions">
                  <button onClick={() => setDialog({ kind: 'restock', product: p })}>Ingreso</button>
                  <button onClick={() => setDialog({ kind: 'adjust', product: p })}>Ajustar</button>
                  <button onClick={() => setDialog({ kind: 'product', product: p })}>Editar</button>
                </td>
              </tr>
            ))}
            {products.length === 0 && (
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
    </Shell>
  );
}
