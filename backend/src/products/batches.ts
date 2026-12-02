import { EntityManager, IsNull } from 'typeorm';
import { round3 } from '../common/numeric';
import { ProductBatch } from './product.entity';

export interface Allocation {
  expiresAt: string | null;
  quantity: number;
}

// Suma stock a un lote con esa fecha de vencimiento (si ya existe lo agranda, si no crea uno).
export async function addToBatch(m: EntityManager, productId: string, quantity: number, expiresAt: string | null) {
  const existing = await m.findOne(ProductBatch, {
    where: { productId, expiresAt: expiresAt ?? IsNull() },
    lock: { mode: 'pessimistic_write' },
  });
  if (existing) {
    existing.quantity = round3(existing.quantity + quantity);
    await m.save(existing);
  } else {
    await m.save(m.create(ProductBatch, { productId, quantity, expiresAt }));
  }
}

// Descuenta stock empezando por el lote que vence antes; los lotes sin fecha van al final.
// Devuelve de qué lotes salió, para poder devolverlo igual si se anula la venta.
export async function consumeFefo(m: EntityManager, productId: string, quantity: number): Promise<Allocation[]> {
  const batches = await m.find(ProductBatch, {
    where: { productId },
    order: { expiresAt: { direction: 'ASC', nulls: 'LAST' }, createdAt: 'ASC' },
    lock: { mode: 'pessimistic_write' },
  });
  const out: Allocation[] = [];
  let left = quantity;
  for (const b of batches) {
    if (left <= 0) break;
    const take = round3(Math.min(b.quantity, left));
    out.push({ expiresAt: b.expiresAt, quantity: take });
    left = round3(left - take);
    b.quantity = round3(b.quantity - take);
    if (b.quantity <= 0) await m.remove(b);
    else await m.save(b);
  }
  // Si los lotes no alcanzan (datos viejos sin migrar) no se bloquea la operación.
  if (left > 0) out.push({ expiresAt: null, quantity: left });
  return out;
}
