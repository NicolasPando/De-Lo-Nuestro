import { Column, CreateDateColumn, Entity, Generated, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn } from 'typeorm';
import { numeric } from '../common/numeric';
import { Allocation } from '../products/batches';
import { Unit } from '../products/product.entity';

@Entity('sales')
export class Sale {
  @PrimaryGeneratedColumn('uuid') id: string;
  // N° correlativo de venta, legible para el Excel.
  @Column() @Generated('increment') number: number;
  @Column('numeric', { precision: 12, scale: 2, transformer: numeric }) total: number;
  @Column({ default: false }) paidInCash: boolean;
  @Column({ type: 'timestamptz', nullable: true }) voidedAt: Date | null;
  @CreateDateColumn() createdAt: Date;
  @OneToMany(() => SaleItem, (i) => i.sale, { cascade: true }) items: SaleItem[];
}

// Guarda una "foto" del producto al momento de la venta (nombre, precio, costo),
// así el historial no cambia si después se edita el producto.
@Entity('sale_items')
export class SaleItem {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ type: 'uuid' }) saleId: string;
  @ManyToOne(() => Sale, (s) => s.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'saleId' })
  sale: Sale;
  @Column({ type: 'uuid' }) productId: string;
  @Column() productName: string;
  @Column({ type: 'varchar', nullable: true }) categoryName: string | null;
  @Column({ type: 'varchar' }) unit: Unit;
  @Column('numeric', { precision: 12, scale: 3, transformer: numeric }) quantity: number;
  @Column('numeric', { precision: 12, scale: 2, transformer: numeric }) unitPrice: number;
  @Column('numeric', { precision: 12, scale: 2, transformer: numeric }) unitCost: number;
  @Column('numeric', { precision: 12, scale: 2, transformer: numeric }) subtotal: number;
  // De qué lotes salió el stock (para devolverlo al mismo lote si se anula la venta)
  @Column({ type: 'jsonb', nullable: true }) allocations: Allocation[] | null;
}
