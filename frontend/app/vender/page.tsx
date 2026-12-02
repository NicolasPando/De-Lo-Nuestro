'use client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { money, num, qty } from '@/lib/format';
import { Product, Sale } from '@/lib/types';

interface Line {
  product: Product;
  quantity: string;
  unitPrice: string;
}

const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

export default function VenderPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<Line[]>([]);
  const [cash, setCash] = useState(true);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<Product[]>('/products').then(setProducts).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const matches = useMemo(() => {
    const s = search.trim().toLowerCase();
    return products.filter((p) => !s || p.name.toLowerCase().includes(s) || p.categories.some((c) => c.name.toLowerCase().includes(s))).slice(0, 40);
  }, [products, search]);

  const add = (p: Product) => {
    setDone('');
    setCart((c) => {
      const i = c.findIndex((l) => l.product.id === p.id);
      if (i === -1) return [...c, { product: p, quantity: p.unit === 'KG' ? '' : '1', unitPrice: String(p.salePrice) }];
      if (p.unit === 'KG') return c;
      return c.map((l, j) => (j === i ? { ...l, quantity: String(num(l.quantity) + 1) } : l));
    });
  };
  const edit = (id: string, k: 'quantity' | 'unitPrice', v: string) =>
    setCart((c) => c.map((l) => (l.product.id === id ? { ...l, [k]: v } : l)));
  const drop = (id: string) => setCart((c) => c.filter((l) => l.product.id !== id));

  const subtotal = (l: Line) => round2(num(l.quantity || '0') * num(l.unitPrice || '0'));
  const total = round2(cart.reduce((a, l) => a + subtotal(l), 0));
  const problem = (l: Line) => {
    const q = num(l.quantity || '0');
    if (!(q > 0)) return 'Falta la cantidad';
    if (q > l.product.stock) return `Hay ${qty(l.product.stock, l.product.unit)}`;
    return '';
  };
  const canSell = cart.length > 0 && cart.every((l) => !problem(l));

  async function sell() {
    setBusy(true);
    setError('');
    try {
      const sale = await api<Sale>('/sales', {
        method: 'POST',
        body: JSON.stringify({
          paidInCash: cash,
          items: cart.map((l) => ({ productId: l.product.id, quantity: num(l.quantity), unitPrice: num(l.unitPrice) })),
        }),
      });
      setDone(`Venta #${sale.number} registrada por ${money(sale.total)}`);
      setCart([]);
      load();
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  }

  return (
    <Shell>
      <div className="sell">
        <section>
          <input type="search" placeholder="Buscar producto o categoría…" value={search} onChange={(e) => setSearch(e.target.value)} autoFocus />
          <ul className="pick">
            {matches.map((p) => (
              <li key={p.id}>
                <button onClick={() => add(p)} disabled={p.stock <= 0}>
                  <span>
                    {p.name}
                    <small className="muted block">{p.stock > 0 ? `Stock: ${qty(p.stock, p.unit)}` : 'Sin stock'}</small>
                  </span>
                  <strong>{money(p.salePrice)}{p.unit === 'KG' ? ' /kg' : ''}</strong>
                </button>
              </li>
            ))}
            {matches.length === 0 && <li className="empty">No hay productos para mostrar.</li>}
          </ul>
        </section>

        <section className="cart">
          <h2>Venta actual</h2>
          {cart.length === 0 && <p className="muted">Elegí productos de la lista para agregarlos.</p>}
          {cart.map((l) => (
            <div key={l.product.id} className="line">
              <div className="line-head">
                <strong>{l.product.name}</strong>
                <button className="link" onClick={() => drop(l.product.id)} aria-label={`Quitar ${l.product.name}`}>Quitar</button>
              </div>
              <div className="line-body">
                <label>
                  {l.product.unit === 'KG' ? 'Kilos' : 'Cantidad'}
                  <input type="number" min="0" step={l.product.unit === 'KG' ? '0.001' : '1'} value={l.quantity} onChange={(e) => edit(l.product.id, 'quantity', e.target.value)} />
                </label>
                <label>
                  Precio{l.product.unit === 'KG' ? ' por kg' : ''}
                  <input type="number" min="0" step="any" value={l.unitPrice} onChange={(e) => edit(l.product.id, 'unitPrice', e.target.value)} />
                </label>
                <span className="sub">{money(subtotal(l))}</span>
              </div>
              {problem(l) && <small className="error">{problem(l)}</small>}
            </div>
          ))}

          <div className="total"><span>Total</span><strong>{money(total)}</strong></div>
          <label className="check">
            <input type="checkbox" checked={cash} onChange={(e) => setCash(e.target.checked)} /> Pago en efectivo
          </label>
          {error && <p className="error">{error}</p>}
          {done && <p className="ok">{done}</p>}
          <button className="primary big" onClick={sell} disabled={!canSell || busy}>Registrar venta</button>
        </section>
      </div>
    </Shell>
  );
}
