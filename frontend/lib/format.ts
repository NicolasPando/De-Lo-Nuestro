import { Unit } from './types';

const TZ = 'America/Argentina/Buenos_Aires';

export const money = (n: number) =>
  n.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 2 });

export const qty = (n: number, unit: Unit) =>
  `${n.toLocaleString('es-AR', { maximumFractionDigits: 3 })} ${unit === 'KG' ? 'kg' : 'un'}`;

// Fecha de hoy en Argentina, formato AAAA-MM-DD
export const todayAR = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });

export const daysUntil = (isoDate: string) => Math.round((Date.parse(isoDate) - Date.parse(todayAR())) / 86400000);

// dd/mm (si es de otro año, dd/mm/aa)
export const shortDate = (isoDate: string) => {
  const [y, m, d] = isoDate.split('-');
  return y === todayAR().slice(0, 4) ? `${d}/${m}` : `${d}/${m}/${y.slice(2)}`;
};

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('es-AR', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });

// Acepta coma o punto decimal
export const num = (s: string) => Number(String(s).replace(',', '.'));
