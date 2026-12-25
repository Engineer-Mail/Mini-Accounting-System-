import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const CASHBOX_DIRECTIONS = ['IN', 'OUT'] as const;
const CASHBOX_SOURCE_TYPES = [
  'OPENING_BALANCE',
  'SALES_RECEIPT',
  'CUSTOMER_COLLECTION',
  'PURCHASE_PAYMENT',
  'SUPPLIER_PAYMENT',
  'EXPENSE',
  'OTHER_INCOME',
  'ADJUSTMENT',
  'REVERSAL',
] as const;

export class ListCashboxTransactionsQueryDto {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional({ enum: CASHBOX_DIRECTIONS })
  @IsOptional()
  @IsIn(CASHBOX_DIRECTIONS)
  direction?: (typeof CASHBOX_DIRECTIONS)[number];

  @ApiPropertyOptional({ enum: CASHBOX_SOURCE_TYPES })
  @IsOptional()
  @IsIn(CASHBOX_SOURCE_TYPES)
  sourceType?: (typeof CASHBOX_SOURCE_TYPES)[number];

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

export class CashboxStatementQueryDto {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class PostCashboxOpeningBalanceDto {
  @ApiProperty({ example: '50000.00' })
  @IsNotEmpty()
  @IsString()
  amount!: string;

  @ApiPropertyOptional({ example: '2026-12-25T09:00:00Z' })
  @IsOptional()
  @IsDateString()
  openingDate?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class PostCashboxAdjustmentDto {
  @ApiProperty({ enum: CASHBOX_DIRECTIONS })
  @IsIn(CASHBOX_DIRECTIONS)
  direction!: (typeof CASHBOX_DIRECTIONS)[number];

  @ApiProperty({ example: '1000.00' })
  @IsNotEmpty()
  @IsString()
  amount!: string;

  @ApiProperty({ example: 'تسوية فرق جرد الصندوق' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;

  @ApiPropertyOptional({ example: '2026-12-25T10:00:00Z' })
  @IsOptional()
  @IsDateString()
  transactionDate?: string;
}
