'use client';
import { useCallback, useEffect, useState } from 'react';
import Shell from '@/components/Shell';
import { api, download } from '@/lib/api';
import { dateTime, money, qty, todayAR } from '@/lib/format';
import { Sale } from '@/lib/types';

export default function VentasPage() {
  const [from, setFrom] = useState(todayAR());
  const [to, setTo] = useState(todayAR());
  const [sales, setSales] = useState<Sale[]>([]);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setSales(await api<Sale[]>(`/sales?from=${from}&to=${to}`));
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, [from, to]);
  useEffect(() => {
    load();
  }, [load]);

  const total = sales.reduce((a, s) => a + s.total, 0);
  const cash = sales.filter((s) => s.paidInCash).reduce((a, s) => a + s.total, 0);

  async function exportXlsx() {
    setExporting(true);
    try {
      await download(`/sales/export?from=${from}&to=${to}`, `ventas_${from}_${to}.xlsx`);
    } catch (e) {
      setError((e as Error).message);
    }
    setExporting(false);
  }

  async function anular(s: Sale) {
    if (!confirm(`¿Anular la venta #${s.number} por ${money(s.total)}? El stock vuelve a sumarse.`)) return;
    try {
      await api(`/sales/${s.id}/void`, { method: 'POST' });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <Shell>
      <div className="toolbar">
        <label className="inline">Desde <input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="inline">Hasta <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></label>
        <button onClick={() => { setFrom(todayAR()); setTo(todayAR()); }}>Hoy</button>
        <button onClick={() => { setFrom(todayAR().slice(0, 8) + '01'); setTo(todayAR()); }}>Este mes</button>
        <button className="primary" onClick={exportXlsx} disabled={exporting || sales.length === 0}>Exportar a Excel</button>
      </div>

      <div className="stats">
        <div className="stat"><span>Ventas</span><strong>{sales.length}</strong></div>
        <div className="stat"><span>Total vendido</span><strong>{money(total)}</strong></div>
        <div className="stat"><span>En efectivo</span><strong>{money(cash)}</strong></div>
        <div className="stat"><span>Otros medios</span><strong>{money(total - cash)}</strong></div>
      </div>

      {error && <p className="error">{error}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>N°</th><th>Fecha</th><th>Detalle</th><th>Pago</th><th className="num">Total</th><th /></tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id}>
                <td>#{s.number}</td>
                <td>{dateTime(s.createdAt)}</td>
                <td>{s.items.map((i) => `${i.productName} (${qty(i.quantity, i.unit)})`).join(', ')}</td>
                <td>{s.paidInCash ? 'Efectivo' : 'Otro medio'}</td>
                <td className="num">{money(s.total)}</td>
                <td><div className="row-actions"><button className="danger" onClick={() => anular(s)}>Anular</button></div></td>
              </tr>
            ))}
            {sales.length === 0 && <tr><td colSpan={6} className="empty">No hay ventas en este período.</td></tr>}
          </tbody>
        </table>
      </div>
    </Shell>
  );
}
