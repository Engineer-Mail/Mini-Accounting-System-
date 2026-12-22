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

export class CreateExpenseCategoryDto {
  @ApiProperty({ example: 'إيجار' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ example: 'إيجار المحل أو المستودع' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateExpenseCategoryDto {
  @ApiPropertyOptional({ example: 'إيجار المحل' })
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

export class UpdateCategoryStatusDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isActive!: boolean;
}

export class CreateExpenseDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  expenseCategoryId!: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  cashboxId?: string;

  @ApiProperty({ example: '2026-12-22T12:00:00Z' })
  @IsDateString()
  expenseDate!: string;

  @ApiProperty({ example: '500.00' })
  @IsString()
  @IsNotEmpty()
  amount!: string;

  @ApiPropertyOptional({ example: 'CASH', default: 'CASH' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  paymentMethod?: string;

  @ApiProperty({ example: 'مصروف نقل بضاعة' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description!: string;
}

export class CancelReasonDto {
  @ApiProperty({ example: 'تم تسجيل المصروف بالخطأ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class ListExpensesQueryDto {
  @ApiPropertyOptional({ enum: ['POSTED', 'CANCELLED'] })
  @IsOptional()
  @IsIn(['POSTED', 'CANCELLED'])
  status?: 'POSTED' | 'CANCELLED';

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  expenseCategoryId?: string;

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
