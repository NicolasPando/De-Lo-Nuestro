import { Column, CreateDateColumn, Entity, Index, JoinColumn, JoinTable, ManyToMany, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { Category } from '../categories/category.entity';
import { numeric } from '../common/numeric';

export enum Unit {
  UNIDAD = 'UNIDAD',
  KG = 'KG',
}

@Entity('products')
export class Product {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column() name: string;
  @Column({ type: 'varchar', default: Unit.UNIDAD }) unit: Unit;
  @Column('numeric', { precision: 12, scale: 2, default: 0, transformer: numeric }) costPrice: number;
  @Column('numeric', { precision: 12, scale: 2, default: 0, transformer: numeric }) salePrice: number;
  // Stock total = suma de las cantidades de sus lotes (se mantiene sincronizado en cada operación).
  @Column('numeric', { precision: 12, scale: 3, default: 0, transformer: numeric }) stock: number;
  // Alerta propia de cada producto: se avisa cuando stock <= lowStockThreshold.
  @Column('numeric', { precision: 12, scale: 3, default: 0, transformer: numeric }) lowStockThreshold: number;
  @Column({ default: true }) active: boolean;
  @CreateDateColumn() createdAt: Date;

  // Un producto puede tener varias categorías (opcionales).
  @ManyToMany(() => Category)
  @JoinTable({ name: 'product_categories', joinColumn: { name: 'productId' }, inverseJoinColumn: { name: 'categoryId' } })
  categories: Category[];

  @OneToMany(() => ProductBatch, (b) => b.product)
  batches: ProductBatch[];

  // LEGACY: columnas de la versión anterior (una sola categoría y un vencimiento por producto).
  // Solo se mantienen para migrar los datos viejos (ver migrate-legacy.ts). Se pueden borrar más adelante.
  @Column({ name: 'categoryId', type: 'uuid', nullable: true, select: false }) legacyCategoryId: string | null;
  @Column({ name: 'expiresAt', type: 'date', nullable: true, select: false }) legacyExpiresAt: string | null;
}

// Un lote es stock que entró junto y vence en la misma fecha. Las ventas descuentan primero el lote
// que vence antes (FEFO), así el stock viejo sale antes que el nuevo.
@Entity('product_batches')
export class ProductBatch {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column({ type: 'uuid' }) productId: string;
  @ManyToOne(() => Product, (p) => p.batches, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'productId' })
  product: Product;
  // Cantidad que queda en este lote
  @Column('numeric', { precision: 12, scale: 3, transformer: numeric }) quantity: number;
  @Column({ type: 'date', nullable: true }) expiresAt: string | null;
  @CreateDateColumn() createdAt: Date;
}
