import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { AdjustDto, CreateProductDto, RestockDto, UpdateBatchDto, UpdateProductDto } from './products.dto';
import { ProductsService } from './products.service';

@Controller('products')
export class ProductsController {
  constructor(private service: ProductsService) {}

  @Get()
  list(@Query() q: { search?: string; categoryId?: string; lowStock?: string; expiring?: string }) {
    return this.service.list(q);
  }

  @Get('summary')
  summary() {
    return this.service.summary();
  }

  @Post()
  create(@Body() dto: CreateProductDto) {
    return this.service.create(dto);
  }

  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateProductDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.remove(id);
  }

  @Post(':id/restock')
  restock(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RestockDto) {
    return this.service.restock(id, dto);
  }

  @Post(':id/adjust')
  adjust(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AdjustDto) {
    return this.service.adjust(id, dto);
  }

  @Get(':id/batches')
  batches(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.listBatches(id);
  }

  @Patch(':id/batches/:batchId')
  updateBatch(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @Body() dto: UpdateBatchDto,
  ) {
    return this.service.updateBatch(id, batchId, dto.expiresAt ?? null);
  }

  @Get(':id/movements')
  history(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.history(id);
  }
}
