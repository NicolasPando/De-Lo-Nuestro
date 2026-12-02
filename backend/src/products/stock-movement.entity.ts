import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { numeric } from '../common/numeric';

export enum MovementType {
  INGRESO = 'INGRESO',
  VENTA = 'VENTA',
  AJUSTE = 'AJUSTE',
  ANULACION = 'ANULACION',
}

// Historial de stock. quantity es con signo: + entra, - sale.
@Entity('stock_movements')
export class StockMovement {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Index() @Column({ type: 'uuid' }) productId: string;
  @Column({ type: 'varchar' }) type: MovementType;
  @Column('numeric', { precision: 12, scale: 3, transformer: numeric }) quantity: number;
  @Column('numeric', { precision: 12, scale: 2, nullable: true, transformer: numeric }) unitCost: number | null;
  @Column({ type: 'varchar', nullable: true }) note: string | null;
  @Column({ type: 'uuid', nullable: true }) saleId: string | null;
  @CreateDateColumn() createdAt: Date;
}
