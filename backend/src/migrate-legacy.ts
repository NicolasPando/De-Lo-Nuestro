import { Logger } from '@nestjs/common';
import { DataSource } from 'typeorm';

// Pasa los datos de la versión anterior al modelo nuevo. Es seguro correrlo en cada arranque:
//  - la categoría única de cada producto pasa a la tabla de categorías múltiples
//  - el stock existente se convierte en un lote con el vencimiento que tenía el producto
export async function migrateLegacy(ds: DataSource) {
  const log = new Logger('MigrateLegacy');
  try {
    await ds.transaction(async (m) => {
      await m.query(`
        INSERT INTO product_categories ("productId", "categoryId")
        SELECT id, "categoryId" FROM products WHERE "categoryId" IS NOT NULL
        ON CONFLICT DO NOTHING`);
      await m.query(`UPDATE products SET "categoryId" = NULL WHERE "categoryId" IS NOT NULL`);

      await m.query(`
        INSERT INTO product_batches (id, "productId", quantity, "expiresAt")
        SELECT gen_random_uuid(), p.id, p.stock, p."expiresAt" FROM products p
        WHERE p.stock > 0 AND NOT EXISTS (SELECT 1 FROM product_batches b WHERE b."productId" = p.id)`);
      await m.query(`UPDATE products SET "expiresAt" = NULL WHERE "expiresAt" IS NOT NULL`);
    });
  } catch (e) {
    log.error(`No se pudo migrar datos viejos (¿está activado DB_SYNC?): ${(e as Error).message}`);
  }
}
