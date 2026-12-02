import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as ExcelJS from 'exceljs';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Category } from '../categories/category.entity';
import { round2, round3 } from '../common/numeric';
import { addToBatch, consumeFefo } from '../products/batches';
import { Product } from '../products/product.entity';
import { MovementType, StockMovement } from '../products/stock-movement.entity';
import { Sale, SaleItem } from './sale.entity';
import { SALES_SHEET } from './sales-export';
import { CreateSaleDto } from './sales.dto';

// Los filtros de fecha se interpretan en hora Argentina (UTC-3, sin horario de verano).
const dayStart = (d: string) => new Date(`${d}T00:00:00-03:00`);
const dayEnd = (d: string) => new Date(`${d}T23:59:59.999-03:00`);
const isDate = (d?: string) => !d || /^\d{4}-\d{2}-\d{2}$/.test(d);

@Injectable()
export class SalesService {
  constructor(@InjectRepository(Sale) private sales: Repository<Sale>, private ds: DataSource) {}

  create(dto: CreateSaleDto) {
    return this.ds.transaction(async (m) => {
      // Si un producto viene repetido, se suman las cantidades.
      const lines = new Map<string, { quantity: number; unitPrice?: number }>();
      for (const it of dto.items) {
        const prev = lines.get(it.productId);
        lines.set(it.productId, { quantity: round3((prev?.quantity ?? 0) + it.quantity), unitPrice: prev?.unitPrice ?? it.unitPrice });
      }

      const items: SaleItem[] = [];
      const updates: { product: Product; quantity: number }[] = [];
      let total = 0;
      for (const [productId, line] of lines) {
        const product = await m.findOne(Product, { where: { id: productId, active: true }, lock: { mode: 'pessimistic_write' } });
        if (!product) throw new BadRequestException('Un producto de la venta ya no existe');
        if (product.stock < line.quantity) {
          throw new BadRequestException(`Stock insuficiente de ${product.name} (disponible: ${product.stock})`);
        }
        const cats = await m
          .createQueryBuilder(Category, 'c')
          .innerJoin('product_categories', 'pc', 'pc."categoryId" = c.id')
          .where('pc."productId" = :id', { id: productId })
          .orderBy('c.name', 'ASC')
          .getMany();
        const allocations = await consumeFefo(m, productId, line.quantity);
        const unitPrice = line.unitPrice ?? product.salePrice;
        const subtotal = round2(line.quantity * unitPrice);
        total += subtotal;
        items.push(
          m.create(SaleItem, {
            productId,
            productName: product.name,
            categoryName: cats.length ? cats.map((c) => c.name).join(', ') : null,
            unit: product.unit,
            quantity: line.quantity,
            unitPrice,
            unitCost: product.costPrice,
            subtotal,
            allocations,
          }),
        );
        updates.push({ product, quantity: line.quantity });
      }

      const sale = await m.save(m.create(Sale, { total: round2(total), paidInCash: dto.paidInCash, items }));
      for (const { product, quantity } of updates) {
        product.stock = round3(product.stock - quantity);
        await m.save(product);
        await m.save(m.create(StockMovement, { productId: product.id, type: MovementType.VENTA, quantity: -quantity, saleId: sale.id }));
      }
      return sale;
    });
  }

  findRange(from?: string, to?: string, order: 'ASC' | 'DESC' = 'DESC') {
    if (!isDate(from) || !isDate(to)) throw new BadRequestException('Fecha inválida (usar AAAA-MM-DD)');
    const qb = this.sales
      .createQueryBuilder('s')
      .leftJoinAndSelect('s.items', 'i')
      .where('s.voidedAt IS NULL')
      .orderBy('s.createdAt', order)
      .addOrderBy('i.productName', 'ASC');
    if (from) qb.andWhere('s.createdAt >= :from', { from: dayStart(from) });
    if (to) qb.andWhere('s.createdAt <= :to', { to: dayEnd(to) });
    return qb.getMany();
  }

  // Anular una venta: queda marcada, deja de contar en totales/Excel y devuelve el stock.
  void(id: string) {
    return this.ds.transaction(async (m) => {
      const res = await m.update(Sale, { id, voidedAt: IsNull() }, { voidedAt: new Date() });
      if (!res.affected) throw new NotFoundException('La venta no existe o ya fue anulada');
      const items = await m.find(SaleItem, { where: { saleId: id } });
      for (const it of items) {
        const product = await m.findOne(Product, { where: { id: it.productId }, lock: { mode: 'pessimistic_write' } });
        if (!product) continue;
        product.stock = round3(product.stock + it.quantity);
        await m.save(product);
        // Devuelve el stock a los mismos lotes de donde salió (si no se sabe, queda sin fecha).
        for (const a of it.allocations ?? [{ expiresAt: null, quantity: it.quantity }]) {
          await addToBatch(m, it.productId, a.quantity, a.expiresAt);
        }
        await m.save(m.create(StockMovement, { productId: it.productId, type: MovementType.ANULACION, quantity: it.quantity, saleId: id }));
      }
      return { ok: true };
    });
  }

  async exportXlsx(from?: string, to?: string) {
    const sales = await this.findRange(from, to, 'ASC');
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(SALES_SHEET.name);
    ws.columns = SALES_SHEET.columns.map((c) => ({ header: c.header, key: c.key, width: c.width, style: c.numFmt ? { numFmt: c.numFmt } : {} }));
    ws.getRow(1).font = { bold: true };
    ws.views = [{ state: 'frozen', ySplit: 1 }];

    let total = 0;
    for (const sale of sales) {
      for (const item of sale.items) {
        ws.addRow(Object.fromEntries(SALES_SHEET.columns.map((c) => [c.key, c.value(sale, item)])));
        total += item.subtotal;
      }
    }
    const footer = ws.addRow({ [SALES_SHEET.columns[0].key]: 'TOTAL', [SALES_SHEET.totalKey]: round2(total) });
    footer.font = { bold: true };

    return Buffer.from(await wb.xlsx.writeBuffer());
  }
}
