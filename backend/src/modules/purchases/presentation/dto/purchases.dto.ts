import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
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
import { DiscountTypeDto } from '../../../sales/presentation/dto/sales.dto.js';

export class PurchaseInvoiceItemInputDto {
  @ApiProperty()
  @IsUUID()
  productId!: string;

  @ApiProperty({ example: '10.000' })
  @IsNotEmpty()
  @IsString()
  quantity!: string;

  @ApiProperty({ example: '1100.00' })
  @IsNotEmpty()
  @IsString()
  unitCost!: string;
}

export class CreatePurchaseInvoiceDto {
  @ApiPropertyOptional({ example: '2026-12-21T10:30:00Z' })
  @IsOptional()
  @IsDateString()
  invoiceDate?: string;

  @ApiProperty()
  @IsUUID()
  supplierId!: string;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  supplierInvoiceNumber?: string;

  @ApiProperty({ type: [PurchaseInvoiceItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => PurchaseInvoiceItemInputDto)
  items!: PurchaseInvoiceItemInputDto[];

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

export class UpdatePurchaseInvoiceDto extends CreatePurchaseInvoiceDto {}

export class PostPurchaseInvoiceDto {
  @ApiPropertyOptional({ example: '0.00', description: 'Actual cash paid at posting' })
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

export class CancelPurchaseInvoiceDto {
  @ApiProperty({ example: 'تم إدخال الفاتورة بالخطأ' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  reason!: string;
}

export class ListPurchaseInvoicesQueryDto extends PaginationQueryDto {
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
  supplierId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;
}

export class CreateSupplierPaymentDto {
  @ApiProperty()
  @IsUUID()
  supplierId!: string;

  @ApiProperty()
  @IsUUID()
  purchaseInvoiceId!: string;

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
