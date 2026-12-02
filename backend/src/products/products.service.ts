import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Not, Repository } from 'typeorm';
import { Category } from '../categories/category.entity';
import { round2, round3 } from '../common/numeric';
import { addToBatch, consumeFefo } from './batches';
import { AdjustDto, CreateProductDto, RestockDto, UpdateProductDto } from './products.dto';
import { Product, ProductBatch } from './product.entity';
import { MovementType, StockMovement } from './stock-movement.entity';

export const EXPIRING_DAYS = 7;

const addDays = (days: number) => {
  const d = new Date(Date.now() - 3 * 3600 * 1000); // hora Argentina (UTC-3)
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const EXPIRING_SQL =
  'EXISTS (SELECT 1 FROM product_batches xb WHERE xb."productId" = p.id AND xb."expiresAt" IS NOT NULL AND xb."expiresAt" <= :limit)';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private repo: Repository<Product>,
    @InjectRepository(ProductBatch) private batches: Repository<ProductBatch>,
    @InjectRepository(StockMovement) private movements: Repository<StockMovement>,
    @InjectRepository(Category) private categories: Repository<Category>,
    private ds: DataSource,
  ) {}

  list(q: { search?: string; categoryId?: string; lowStock?: string; expiring?: string }) {
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.categories', 'c')
      .leftJoinAndSelect('p.batches', 'b')
      .where('p.active = true')
      .orderBy('p.name', 'ASC')
      .addOrderBy('b.expiresAt', 'ASC', 'NULLS LAST')
      .addOrderBy('c.name', 'ASC');
    if (q.search) {
      qb.andWhere(
        `(p.name ILIKE :s OR EXISTS (SELECT 1 FROM product_categories pc JOIN categories cc ON cc.id = pc."categoryId"
          WHERE pc."productId" = p.id AND cc.name ILIKE :s))`,
        { s: `%${q.search}%` },
      );
    }
    if (q.categoryId === 'none') {
      qb.andWhere('NOT EXISTS (SELECT 1 FROM product_categories pc WHERE pc."productId" = p.id)');
    } else if (q.categoryId) {
      qb.andWhere('EXISTS (SELECT 1 FROM product_categories pc WHERE pc."productId" = p.id AND pc."categoryId" = :cid)', { cid: q.categoryId });
    }
    if (q.lowStock === 'true') qb.andWhere('p.stock <= p."lowStockThreshold"');
    if (q.expiring === 'true') qb.andWhere(EXPIRING_SQL, { limit: addDays(EXPIRING_DAYS) });
    return qb.getMany();
  }

  async summary() {
    const r = await this.repo
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.stock * p."costPrice"), 0)', 'costValue')
      .addSelect('COALESCE(SUM(p.stock * p."salePrice"), 0)', 'saleValue')
      .addSelect('COUNT(*) FILTER (WHERE p.stock <= p."lowStockThreshold")', 'lowStock')
      .where('p.active = true')
      .getRawOne();
    const expiring = await this.repo
      .createQueryBuilder('p')
      .where('p.active = true')
      .andWhere(EXPIRING_SQL, { limit: addDays(EXPIRING_DAYS) })
      .getCount();
    return {
      costValue: round2(parseFloat(r.costValue)),
      saleValue: round2(parseFloat(r.saleValue)),
      lowStock: parseInt(r.lowStock, 10),
      expiring,
      expiringDays: EXPIRING_DAYS,
    };
  }

  async create(dto: CreateProductDto) {
    const stock = dto.stock ?? 0;
    const categories = dto.categoryIds?.length ? await this.categories.findBy({ id: In(dto.categoryIds) }) : [];
    return this.ds.transaction(async (m) => {
      const product = await m.save(
        m.create(Product, {
          name: dto.name.trim(),
          unit: dto.unit,
          costPrice: dto.costPrice,
          salePrice: dto.salePrice,
          stock,
          lowStockThreshold: dto.lowStockThreshold ?? 0,
          categories,
        }),
      );
      if (stock > 0) {
        await addToBatch(m, product.id, stock, dto.expiresAt ?? null);
        await m.save(
          m.create(StockMovement, { productId: product.id, type: MovementType.INGRESO, quantity: stock, unitCost: dto.costPrice, note: 'Stock inicial' }),
        );
      }
      return product;
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    const product = await this.repo.findOne({ where: { id }, relations: { categories: true } });
    if (!product) throw new NotFoundException('Producto no encontrado');
    const { categoryIds, ...rest } = dto;
    if (rest.name !== undefined) rest.name = rest.name.trim();
    Object.assign(product, rest);
    if (categoryIds !== undefined) {
      product.categories = categoryIds.length ? await this.categories.findBy({ id: In(categoryIds) }) : [];
    }
    return this.repo.save(product);
  }

  // Baja lógica: conserva el historial de ventas y movimientos.
  async remove(id: string) {
    await this.update(id, { active: false });
    return { ok: true };
  }

  restock(id: string, dto: RestockDto) {
    return this.ds.transaction(async (m) => {
      const product = await this.lock(m, id);
      product.stock = round3(product.stock + dto.quantity);
      if (dto.unitCost !== undefined) product.costPrice = dto.unitCost;
      if (dto.salePrice !== undefined) product.salePrice = dto.salePrice;
      await m.save(product);
      await addToBatch(m, id, dto.quantity, dto.expiresAt ?? null);
      await m.save(
        m.create(StockMovement, {
          productId: id,
          type: MovementType.INGRESO,
          quantity: dto.quantity,
          unitCost: dto.unitCost ?? product.costPrice,
          note: dto.note ?? null,
        }),
      );
      return product;
    });
  }

  adjust(id: string, dto: AdjustDto) {
    return this.ds.transaction(async (m) => {
      const product = await this.lock(m, id);
      const delta = round3(dto.newStock - product.stock);
      if (delta === 0) throw new BadRequestException('El stock ya es ese valor');
      if (delta > 0) await addToBatch(m, id, delta, dto.expiresAt ?? null);
      else await consumeFefo(m, id, -delta);
      product.stock = dto.newStock;
      await m.save(product);
      await m.save(
        m.create(StockMovement, { productId: id, type: MovementType.AJUSTE, quantity: delta, note: dto.note ?? null }),
      );
      return product;
    });
  }

  listBatches(productId: string) {
    return this.batches.find({ where: { productId }, order: { expiresAt: { direction: 'ASC', nulls: 'LAST' } } });
  }

  // Corrige la fecha de un lote (por ejemplo si se cargó mal). Si ya hay otro lote con esa fecha, se unen.
  updateBatch(productId: string, batchId: string, expiresAt: string | null) {
    return this.ds.transaction(async (m) => {
      const batch = await m.findOne(ProductBatch, { where: { id: batchId, productId } });
      if (!batch) throw new NotFoundException('Lote no encontrado');
      const same = await m.findOne(ProductBatch, {
        where: { productId, expiresAt: expiresAt ?? IsNull(), id: Not(batchId) },
      });
      if (same) {
        same.quantity = round3(same.quantity + batch.quantity);
        await m.save(same);
        await m.remove(batch);
        return same;
      }
      batch.expiresAt = expiresAt;
      return m.save(batch);
    });
  }

  history(id: string) {
    return this.movements.find({ where: { productId: id }, order: { createdAt: 'DESC' }, take: 50 });
  }

  private async lock(m: DataSource['manager'], id: string) {
    const product = await m.findOne(Product, { where: { id }, lock: { mode: 'pessimistic_write' } });
    if (!product) throw new NotFoundException('Producto no encontrado');
    return product;
  }
}
