import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../shared/application/dto/pagination.dto.js';

export enum DiscountTypeDto {
  NONE = 'NONE',
  FIXED = 'FIXED',
  PERCENT = 'PERCENT',
}

export class SalesInvoiceItemInputDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: '2.000' })
  @IsNotEmpty()
  @IsString()
  quantity!: string;

  @ApiProperty({ example: '1500.00' })
  @IsNotEmpty()
  @IsString()
  unitPrice!: string;
}

export class CreateSalesInvoiceDto {
  @ApiPropertyOptional({ example: '2026-12-21T10:30:00Z' })
  @IsOptional()
  @IsDateString()
  invoiceDate?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  customerId?: string | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isWalkIn?: boolean;

  @ApiProperty({ type: [SalesInvoiceItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SalesInvoiceItemInputDto)
  items!: SalesInvoiceItemInputDto[];

  @ApiPropertyOptional({ enum: DiscountTypeDto, default: DiscountTypeDto.NONE })
  @IsOptional()
  @IsEnum(DiscountTypeDto)
  discountType?: DiscountTypeDto;

  @ApiPropertyOptional({ example: '0.00' })
  @IsOptional()
  @IsString()
  discountValue?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdateSalesInvoiceDto extends CreateSalesInvoiceDto {}

export class PostSalesInvoiceDto {
  @ApiPropertyOptional({ example: '0.00', description: 'Actual cash received at posting' })
  @IsOptional()
  @IsString()
  paidAmount?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cashboxId?: string;

  @ApiPropertyOptional({ example: '2026-12-21T10:30:00Z' })
  @IsOptional()
  @IsDateString()
  paymentDate?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class CancelSalesInvoiceDto {
  @ApiProperty({ example: 'تم إدخال الفاتورة بالخطأ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class ListSalesInvoicesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ['DRAFT', 'POSTED', 'CANCELLED'] })
  @IsOptional()
  @IsString()
  status?: string;

  @ApiPropertyOptional({ enum: ['UNPAID', 'PARTIALLY_PAID', 'PAID'] })
  @IsOptional()
  @IsString()
  paymentState?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class CreateCustomerReceiptDto {
  @ApiProperty()
  @IsUUID()
  customerId!: string;

  @ApiProperty()
  @IsUUID()
  salesInvoiceId!: string;

  @ApiProperty({ example: '500.00' })
  @IsNotEmpty()
  @IsString()
  amount!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  cashboxId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  transactionDate?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  idempotencyKey?: string;
}

export class CancelPaymentDto {
  @ApiProperty({ example: 'خطأ في مبلغ التحصيل' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}
