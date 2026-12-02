import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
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
  @Column('numeric', { precision: 12, scale: 3, default: 0, transformer: numeric }) stock: number;
  // Alerta propia de cada producto: se avisa cuando stock <= lowStockThreshold.
  @Column('numeric', { precision: 12, scale: 3, default: 0, transformer: numeric }) lowStockThreshold: number;
  @Column({ type: 'date', nullable: true }) expiresAt: string | null;
  @Column({ default: true }) active: boolean;
  @Column({ type: 'uuid', nullable: true }) categoryId: string | null;
  @ManyToOne(() => Category, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'categoryId' })
  category: Category | null;
  @CreateDateColumn() createdAt: Date;
}
