'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api } from '@/lib/api';
import { Category } from '@/lib/types';

export default function CategoriasPage() {
  const [items, setItems] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(() => {
    api<Category[]>('/categories').then(setItems).catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      setError('');
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await api('/categories', { method: 'POST', body: JSON.stringify({ name }) });
      setName('');
    });
  };

  return (
    <Shell>
      <h1>Categorías</h1>
      <p className="muted">Son opcionales: sirven para filtrar rápido el stock (por ejemplo "Pollo" o "Fiambres").</p>
      <form className="toolbar" onSubmit={add}>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Nueva categoría" required />
        <button className="primary">Agregar</button>
      </form>
      {error && <p className="error">{error}</p>}
      <ul className="cats">
        {items.map((c) => (
          <li key={c.id}>
            <span>{c.name}</span>
            <span className="row-actions">
              <button onClick={() => { const n = prompt('Nuevo nombre', c.name); if (n?.trim()) run(() => api(`/categories/${c.id}`, { method: 'PATCH', body: JSON.stringify({ name: n }) })); }}>Renombrar</button>
              <button className="danger" onClick={() => confirm(`¿Eliminar "${c.name}"? Los productos quedan sin categoría.`) && run(() => api(`/categories/${c.id}`, { method: 'DELETE' }))}>Eliminar</button>
            </span>
          </li>
        ))}
        {items.length === 0 && <li className="empty">Todavía no hay categorías.</li>}
      </ul>
    </Shell>
  );
}
