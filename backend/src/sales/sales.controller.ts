import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, StreamableFile } from '@nestjs/common';
import { CreateSaleDto } from './sales.dto';
import { SalesService } from './sales.service';

@Controller('sales')
export class SalesController {
  constructor(private service: SalesService) {}

  @Get()
  list(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.findRange(from, to);
  }

  @Get('export')
  async export(@Query('from') from?: string, @Query('to') to?: string) {
    const buffer = await this.service.exportXlsx(from, to);
    const name = `ventas_${from ?? 'inicio'}_${to ?? 'hoy'}.xlsx`;
    return new StreamableFile(buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="${name}"`,
    });
  }

  @Post()
  create(@Body() dto: CreateSaleDto) {
    return this.service.create(dto);
  }

  @Post(':id/void')
  void(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.void(id);
  }
}
