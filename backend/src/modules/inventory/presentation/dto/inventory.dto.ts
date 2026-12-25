import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../shared/application/dto/pagination.dto.js';
import type {
  DocumentStatusValue,
  InventoryMovementTypeValue,
  StockAdjustmentDirectionType,
} from '../../domain/entities/inventory.entities.js';

const DECIMAL_STRING_REGEX = /^\d+(\.\d{1,3})?$/;
const MONEY_STRING_REGEX = /^\d+(\.\d{1,2})?$/;

const toOptionalBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  if (value === 'true') return true;
  if (value === 'false') return false;
  return value;
};

export class ListInventoryQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(toOptionalBoolean)
  @IsBoolean()
  lowStockOnly?: boolean;
}

export class ListInventoryMovementsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  productId?: string;

  @ApiPropertyOptional({
    enum: [
      'OPENING_STOCK',
      'PURCHASE',
      'SALE',
      'ADJUSTMENT_IN',
      'ADJUSTMENT_OUT',
      'REVERSAL',
    ],
  })
  @IsOptional()
  @IsIn([
    'OPENING_STOCK',
    'PURCHASE',
    'SALE',
    'ADJUSTMENT_IN',
    'ADJUSTMENT_OUT',
    'REVERSAL',
  ])
  movementType?: InventoryMovementTypeValue;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sourceType?: string;

  @ApiPropertyOptional({ example: '2026-12-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class ListLowStockQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;
}

export class ListStockAdjustmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['DRAFT', 'POSTED', 'CANCELLED'] })
  @IsOptional()
  @IsIn(['DRAFT', 'POSTED', 'CANCELLED'])
  status?: DocumentStatusValue;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class StockAdjustmentItemDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ enum: ['INCREASE', 'DECREASE'] })
  @IsIn(['INCREASE', 'DECREASE'])
  direction!: StockAdjustmentDirectionType;

  @ApiProperty({ example: '3.000' })
  @Transform(({ value }) =>
    value === undefined || value === null ? value : String(value).trim(),
  )
  @IsString()
  @Matches(DECIMAL_STRING_REGEX, {
    message: 'الكمية يجب أن تكون رقماً موجباً بحد أقصى 3 منازل عشرية',
  })
  quantity!: string;

  @ApiPropertyOptional({ example: '150.00' })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null || value === ''
      ? null
      : String(value).trim(),
  )
  @IsString()
  @Matches(MONEY_STRING_REGEX, {
    message: 'تكلفة الوحدة يجب أن تكون رقماً غير سالب بحد أقصى منزلتين عشريتين',
  })
  unitCost?: string | null;
}

export class CreateStockAdjustmentDto {
  @ApiProperty({ example: '2026-12-22T14:00:00.000Z' })
  @IsDateString()
  adjustmentDate!: string;

  @ApiProperty({ example: 'فرق الجرد الفعلي للمستودع' })
  @IsString()
  @IsNotEmpty({ message: 'سبب التسوية إلزامي' })
  @MaxLength(500)
  reason!: string;

  @ApiProperty({ type: [StockAdjustmentItemDto] })
  @IsArray()
  @ArrayMinSize(1, { message: 'يجب إضافة منتج واحد على الأقل' })
  @ValidateNested({ each: true })
  @Type(() => StockAdjustmentItemDto)
  items!: StockAdjustmentItemDto[];
}

export class UpdateStockAdjustmentDto extends CreateStockAdjustmentDto {}

export class CancelStockAdjustmentDto {
  @ApiProperty({ example: 'تم تسجيل الكمية بالخطأ' })
  @IsString()
  @IsNotEmpty({ message: 'سبب الإلغاء إلزامي' })
  @MaxLength(500)
  reason!: string;
}
