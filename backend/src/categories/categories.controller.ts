import { Body, ConflictException, Controller, Delete, Get, NotFoundException, Param, Patch, Post } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsString, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { Category } from './category.entity';

class CategoryDto {
  @IsString() @MinLength(1) name: string;
}

@Controller('categories')
export class CategoriesController {
  constructor(@InjectRepository(Category) private repo: Repository<Category>) {}

  @Get()
  list() {
    return this.repo.find({ order: { name: 'ASC' } });
  }

  @Post()
  async create(@Body() dto: CategoryDto) {
    const name = dto.name.trim();
    if (await this.repo.findOne({ where: { name } })) throw new ConflictException('Ya existe esa categoría');
    return this.repo.save(this.repo.create({ name }));
  }

  @Patch(':id')
  async rename(@Param('id') id: string, @Body() dto: CategoryDto) {
    const cat = await this.repo.findOne({ where: { id } });
    if (!cat) throw new NotFoundException();
    cat.name = dto.name.trim();
    return this.repo.save(cat);
  }

  // Los productos de la categoría borrada quedan sin categoría (FK en SET NULL).
  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.repo.delete(id);
    return { ok: true };
  }
}
