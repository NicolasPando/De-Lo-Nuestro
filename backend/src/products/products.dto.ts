import { IsArray, IsBoolean, IsDateString, IsEnum, IsNumber, IsOptional, IsString, IsUUID, Min, MinLength } from 'class-validator';
import { Unit } from './product.entity';

export class CreateProductDto {
  @IsString() @MinLength(1) name: string;
  @IsEnum(Unit) unit: Unit;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) costPrice: number;
  @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salePrice: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) stock?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) lowStockThreshold?: number;
  // Vencimiento del stock inicial (arma el primer lote)
  @IsOptional() @IsDateString() expiresAt?: string | null;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) categoryIds?: string[];
}

export class UpdateProductDto {
  @IsOptional() @IsString() @MinLength(1) name?: string;
  @IsOptional() @IsEnum(Unit) unit?: Unit;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) costPrice?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salePrice?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) lowStockThreshold?: number;
  @IsOptional() @IsArray() @IsUUID('all', { each: true }) categoryIds?: string[];
  @IsOptional() @IsBoolean() active?: boolean;
}

export class RestockDto {
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0.001) quantity: number;
  // Costo por unidad/kg de esta compra: actualiza el costo del producto.
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) unitCost?: number;
  @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) salePrice?: number;
  // Vencimiento de lo que entra (es un lote nuevo; no toca las fechas del stock anterior)
  @IsOptional() @IsDateString() expiresAt?: string | null;
  @IsOptional() @IsString() note?: string;
}

// Conteo real: el stock pasa a ser newStock (merma, error de carga, etc.).
// Si baja, se descuenta de los lotes que vencen primero; si sube, se suma como lote nuevo.
export class AdjustDto {
  @IsNumber({ maxDecimalPlaces: 3 }) @Min(0) newStock: number;
  @IsOptional() @IsDateString() expiresAt?: string | null;
  @IsOptional() @IsString() note?: string;
}

export class UpdateBatchDto {
  @IsOptional() @IsDateString() expiresAt?: string | null;
}
