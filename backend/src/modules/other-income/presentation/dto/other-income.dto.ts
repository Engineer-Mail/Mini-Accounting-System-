import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateIncomeCategoryDto {
  @ApiProperty({ example: 'إيرادات متنوعة' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateIncomeCategoryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateIncomeCategoryStatusDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isActive!: boolean;
}

export class CreateOtherIncomeDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  incomeCategoryId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cashboxId?: string;

  @ApiProperty({ example: '2026-12-22T12:00:00Z' })
  @IsDateString()
  incomeDate!: string;

  @ApiProperty({ example: '700.00' })
  @IsString()
  @IsNotEmpty()
  amount!: string;

  @ApiProperty({ example: 'إيراد متنوع' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  source!: string;

  @ApiPropertyOptional({ example: 'CASH', default: 'CASH' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  paymentMethod?: string;

  @ApiProperty({ example: 'إيراد غير ناتج عن البيع' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description!: string;
}

export class CancelIncomeReasonDto {
  @ApiProperty({ example: 'تم تسجيل الإيراد بالخطأ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class ListOtherIncomesQueryDto {
  @ApiPropertyOptional({ enum: ['POSTED', 'CANCELLED'] })
  @IsOptional()
  @IsIn(['POSTED', 'CANCELLED'])
  status?: 'POSTED' | 'CANCELLED';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  incomeCategoryId?: string;

  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
