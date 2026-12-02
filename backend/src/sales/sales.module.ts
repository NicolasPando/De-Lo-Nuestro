import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../categories/category.entity';
import { Product, ProductBatch } from '../products/product.entity';
import { StockMovement } from '../products/stock-movement.entity';
import { Sale, SaleItem } from './sale.entity';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';

@Module({
  imports: [TypeOrmModule.forFeature([Sale, SaleItem, Product, ProductBatch, StockMovement, Category])],
  controllers: [SalesController],
  providers: [SalesService],
})
export class SalesModule {}
