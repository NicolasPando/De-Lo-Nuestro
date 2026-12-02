import { Sale, SaleItem } from './sale.entity';

// ─────────────────────────────────────────────────────────────────────
// FORMATO DEL EXCEL
// Todo lo que define cómo sale el Excel está en este archivo. Cuando llegue
// el Excel de ejemplo, alcanza con ajustar SALES_SHEET (nombre de hoja,
// columnas, orden, formatos) y, si hace falta, el pie de totales.
// Se genera una fila por producto vendido.
// ─────────────────────────────────────────────────────────────────────

const TZ = 'America/Argentina/Buenos_Aires';
const fecha = (d: Date) => d.toLocaleDateString('es-AR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' });
const hora = (d: Date) => d.toLocaleTimeString('es-AR', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false });

export interface ExportColumn {
  header: string;
  key: string;
  width: number;
  numFmt?: string;
  value: (sale: Sale, item: SaleItem) => string | number;
}

export const SALES_SHEET = {
  name: 'Ventas',
  columns: [
    { header: 'Fecha', key: 'fecha', width: 12, value: (s) => fecha(s.createdAt) },
    { header: 'Hora', key: 'hora', width: 8, value: (s) => hora(s.createdAt) },
    { header: 'N° venta', key: 'numero', width: 10, value: (s) => s.number },
    { header: 'Producto', key: 'producto', width: 30, value: (_s, i) => i.productName },
    { header: 'Categoría', key: 'categoria', width: 16, value: (_s, i) => i.categoryName ?? '' },
    { header: 'Cantidad', key: 'cantidad', width: 10, numFmt: '#,##0.###', value: (_s, i) => i.quantity },
    { header: 'Unidad', key: 'unidad', width: 8, value: (_s, i) => (i.unit === 'KG' ? 'kg' : 'un') },
    { header: 'Precio unitario', key: 'precio', width: 15, numFmt: '#,##0.00', value: (_s, i) => i.unitPrice },
    { header: 'Subtotal', key: 'subtotal', width: 14, numFmt: '#,##0.00', value: (_s, i) => i.subtotal },
    { header: 'Efectivo', key: 'efectivo', width: 10, value: (s) => (s.paidInCash ? 'Sí' : 'No') },
  ] as ExportColumn[],
  // Columna sobre la que se suma el total al pie.
  totalKey: 'subtotal',
};
