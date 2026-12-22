import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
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
