import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { round2, round3 } from '../common/numeric';
import { AdjustDto, CreateProductDto, RestockDto, UpdateProductDto } from './products.dto';
import { Product } from './product.entity';
import { MovementType, StockMovement } from './stock-movement.entity';

export const EXPIRING_DAYS = 7;

const addDays = (days: number) => {
  const d = new Date(Date.now() - 3 * 3600 * 1000); // hora Argentina (UTC-3)
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product) private repo: Repository<Product>,
    @InjectRepository(StockMovement) private movements: Repository<StockMovement>,
    private ds: DataSource,
  ) {}

  list(q: { search?: string; categoryId?: string; lowStock?: string; expiring?: string }) {
    const qb = this.repo
      .createQueryBuilder('p')
      .leftJoinAndSelect('p.category', 'c')
      .where('p.active = true')
      .orderBy('p.name', 'ASC');
    if (q.search) qb.andWhere('p.name ILIKE :s', { s: `%${q.search}%` });
    if (q.categoryId === 'none') qb.andWhere('p."categoryId" IS NULL');
    else if (q.categoryId) qb.andWhere('p."categoryId" = :cid', { cid: q.categoryId });
    if (q.lowStock === 'true') qb.andWhere('p.stock <= p."lowStockThreshold"');
    if (q.expiring === 'true') {
      qb.andWhere('p."expiresAt" IS NOT NULL AND p."expiresAt" <= :limit', { limit: addDays(EXPIRING_DAYS) });
    }
    return qb.getMany();
  }

  async summary() {
    const r = await this.repo
      .createQueryBuilder('p')
      .select('COALESCE(SUM(p.stock * p."costPrice"), 0)', 'costValue')
      .addSelect('COALESCE(SUM(p.stock * p."salePrice"), 0)', 'saleValue')
      .addSelect('COUNT(*) FILTER (WHERE p.stock <= p."lowStockThreshold")', 'lowStock')
      .addSelect('COUNT(*) FILTER (WHERE p."expiresAt" IS NOT NULL AND p."expiresAt" <= :limit)', 'expiring')
      .where('p.active = true')
      .setParameter('limit', addDays(EXPIRING_DAYS))
      .getRawOne();
    return {
      costValue: round2(parseFloat(r.costValue)),
      saleValue: round2(parseFloat(r.saleValue)),
      lowStock: parseInt(r.lowStock, 10),
      expiring: parseInt(r.expiring, 10),
      expiringDays: EXPIRING_DAYS,
    };
  }

  async create(dto: CreateProductDto) {
    const stock = dto.stock ?? 0;
    return this.ds.transaction(async (m) => {
      const product = await m.save(
        m.create(Product, {
          name: dto.name.trim(),
          unit: dto.unit,
          costPrice: dto.costPrice,
          salePrice: dto.salePrice,
          stock,
          lowStockThreshold: dto.lowStockThreshold ?? 0,
          expiresAt: dto.expiresAt ?? null,
          categoryId: dto.categoryId ?? null,
        }),
      );
      if (stock > 0) {
        await m.save(
          m.create(StockMovement, {
            productId: product.id,
            type: MovementType.INGRESO,
            quantity: stock,
            unitCost: dto.costPrice,
            note: 'Stock inicial',
          }),
        );
      }
      return product;
    });
  }

  async update(id: string, dto: UpdateProductDto) {
    const product = await this.repo.findOne({ where: { id } });
    if (!product) throw new NotFoundException('Producto no encontrado');
    if (dto.name !== undefined) dto.name = dto.name.trim();
    Object.assign(product, dto);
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
      if (dto.expiresAt !== undefined) product.expiresAt = dto.expiresAt;
      await m.save(product);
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
      product.stock = dto.newStock;
      await m.save(product);
      await m.save(
        m.create(StockMovement, { productId: id, type: MovementType.AJUSTE, quantity: delta, note: dto.note ?? null }),
      );
      return product;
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
