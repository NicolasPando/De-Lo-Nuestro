'use client';
import { useState } from 'react';
import { api } from '@/lib/api';
import { num, qty } from '@/lib/format';
import { Category, Product } from '@/lib/types';
import { Field, Modal } from './Modal';

type Change = React.ChangeEvent<HTMLInputElement | HTMLSelectElement>;

function useSubmit(onDone: () => void) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError('');
    try {
      await fn();
      onDone();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };
  return { error, busy, run };
}

export function ProductModal({ product, categories, onClose, onSaved }: {
  product?: Product;
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState({
    name: product?.name ?? '',
    unit: product?.unit ?? 'UNIDAD',
    costPrice: product ? String(product.costPrice) : '',
    salePrice: product ? String(product.salePrice) : '',
    stock: '',
    lowStockThreshold: product ? String(product.lowStockThreshold) : '',
    expiresAt: product?.expiresAt ?? '',
    categoryId: product?.categoryId ?? '',
  });
  const set = (k: keyof typeof f) => (e: Change) => setF({ ...f, [k]: e.target.value });
  const { error, busy, run } = useSubmit(onSaved);
  const kg = f.unit === 'KG';

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const body = {
      name: f.name,
      unit: f.unit,
      costPrice: num(f.costPrice),
      salePrice: num(f.salePrice),
      lowStockThreshold: num(f.lowStockThreshold || '0'),
      expiresAt: f.expiresAt || null,
      categoryId: f.categoryId || null,
    };
    run(() =>
      product
        ? api(`/products/${product.id}`, { method: 'PATCH', body: JSON.stringify(body) })
        : api('/products', { method: 'POST', body: JSON.stringify({ ...body, stock: num(f.stock || '0') }) }),
    );
  };

  const remove = () => {
    if (!product || !confirm(`¿Eliminar "${product.name}"? Las ventas ya registradas se conservan.`)) return;
    run(() => api(`/products/${product.id}`, { method: 'DELETE' }));
  };

  return (
    <Modal title={product ? 'Editar producto' : 'Nuevo producto'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Nombre">
          <input value={f.name} onChange={set('name')} required autoFocus />
        </Field>
        <div className="row">
          <Field label="Se vende por">
            <select value={f.unit} onChange={set('unit')}>
              <option value="UNIDAD">Unidad</option>
              <option value="KG">Kilo</option>
            </select>
          </Field>
          <Field label="Categoría (opcional)">
            <select value={f.categoryId} onChange={set('categoryId')}>
              <option value="">Sin categoría</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="row">
          <Field label={kg ? 'Costo por kg' : 'Costo por unidad'}>
            <input type="number" step="any" min="0" value={f.costPrice} onChange={set('costPrice')} required />
          </Field>
          <Field label={kg ? 'Precio de venta por kg' : 'Precio de venta'}>
            <input type="number" step="any" min="0" value={f.salePrice} onChange={set('salePrice')} required />
          </Field>
        </div>
        <div className="row">
          {!product && (
            <Field label={kg ? 'Stock inicial (kg)' : 'Stock inicial'}>
              <input type="number" step="any" min="0" value={f.stock} onChange={set('stock')} placeholder="0" />
            </Field>
          )}
          <Field label="Avisar con stock de" hint="Aparece como stock bajo cuando llega a este número o menos">
            <input type="number" step="any" min="0" value={f.lowStockThreshold} onChange={set('lowStockThreshold')} placeholder="0" />
          </Field>
        </div>
        <Field label="Vencimiento (opcional)">
          <input type="date" value={f.expiresAt} onChange={set('expiresAt')} />
        </Field>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          {product && (
            <button type="button" className="danger left" onClick={remove} disabled={busy}>Eliminar</button>
          )}
          <button type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={busy}>Guardar</button>
        </div>
      </form>
    </Modal>
  );
}

export function RestockModal({ product, onClose, onSaved }: { product: Product; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({
    quantity: '',
    unitCost: String(product.costPrice),
    salePrice: String(product.salePrice),
    expiresAt: product.expiresAt ?? '',
    note: '',
  });
  const set = (k: keyof typeof f) => (e: Change) => setF({ ...f, [k]: e.target.value });
  const { error, busy, run } = useSubmit(onSaved);
  const kg = product.unit === 'KG';

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(() =>
      api(`/products/${product.id}/restock`, {
        method: 'POST',
        body: JSON.stringify({
          quantity: num(f.quantity),
          unitCost: num(f.unitCost),
          salePrice: num(f.salePrice),
          expiresAt: f.expiresAt || null,
          note: f.note || undefined,
        }),
      }),
    );
  };

  return (
    <Modal title={`Ingreso de mercadería: ${product.name}`} onClose={onClose}>
      <p className="muted">Stock actual: {qty(product.stock, product.unit)}</p>
      <form onSubmit={save}>
        <Field label={kg ? 'Cantidad que entra (kg)' : 'Cantidad que entra'}>
          <input type="number" step="any" min="0" value={f.quantity} onChange={set('quantity')} required autoFocus />
        </Field>
        <div className="row">
          <Field label={kg ? 'Costo por kg' : 'Costo por unidad'} hint="Actualiza el costo del producto">
            <input type="number" step="any" min="0" value={f.unitCost} onChange={set('unitCost')} required />
          </Field>
          <Field label="Precio de venta" hint="Cambialo si subió el precio">
            <input type="number" step="any" min="0" value={f.salePrice} onChange={set('salePrice')} required />
          </Field>
        </div>
        <Field label="Vencimiento (opcional)">
          <input type="date" value={f.expiresAt} onChange={set('expiresAt')} />
        </Field>
        <Field label="Nota (opcional)">
          <input value={f.note} onChange={set('note')} placeholder="Ej: compra a proveedor" />
        </Field>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={busy}>Registrar ingreso</button>
        </div>
      </form>
    </Modal>
  );
}

export function AdjustModal({ product, onClose, onSaved }: { product: Product; onClose: () => void; onSaved: () => void }) {
  const [newStock, setNewStock] = useState(String(product.stock));
  const [note, setNote] = useState('');
  const { error, busy, run } = useSubmit(onSaved);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(() =>
      api(`/products/${product.id}/adjust`, {
        method: 'POST',
        body: JSON.stringify({ newStock: num(newStock), note: note || undefined }),
      }),
    );
  };

  return (
    <Modal title={`Ajustar stock: ${product.name}`} onClose={onClose}>
      <p className="muted">Usalo cuando lo que contás en el local no coincide con el sistema (merma, error de carga, etc.).</p>
      <form onSubmit={save}>
        <Field label={`Stock real contado (${product.unit === 'KG' ? 'kg' : 'unidades'})`}>
          <input type="number" step="any" min="0" value={newStock} onChange={(e) => setNewStock(e.target.value)} required autoFocus />
        </Field>
        <Field label="Motivo (opcional)">
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej: merma, vencido, error de carga" />
        </Field>
        {error && <p className="error">{error}</p>}
        <div className="actions">
          <button type="button" onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={busy}>Guardar ajuste</button>
        </div>
      </form>
    </Modal>
  );
}
