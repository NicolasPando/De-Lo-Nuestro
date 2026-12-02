import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Category } from '../categories/category.entity';
import { Product, ProductBatch } from './product.entity';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';
import { StockMovement } from './stock-movement.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Product, ProductBatch, StockMovement, Category])],
  controllers: [ProductsController],
  providers: [ProductsService],
})
export class ProductsModule {}
