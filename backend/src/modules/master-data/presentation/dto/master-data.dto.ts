import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsDateString,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';
import { PaginationQueryDto } from '../../../../shared/application/dto/pagination.dto.js';

export class CreateCategoryDto {
  @ApiProperty({ example: 'مشروبات' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name!: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}

export class UpdateCategoryDto {
  @ApiPropertyOptional({ example: 'مشروبات باردة' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(150)
  name?: string;

  @ApiPropertyOptional({ maxLength: 500, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string | null;
}

export class SetActiveStatusDto {
  @ApiProperty()
  @IsBoolean()
  isActive!: boolean;
}

export class CreateUnitDto {
  @ApiProperty({ example: 'كيلو' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @ApiPropertyOptional({ example: 'كجم' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  symbol?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  allowDecimals?: boolean;
}

export class UpdateUnitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  symbol?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowDecimals?: boolean;
}

export class ListProductsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  categoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  isActive?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  lowStockOnly?: string;
}

export class CreateProductDto {
  @ApiProperty({ example: 'PRD-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  code!: string;

  @ApiProperty({ example: 'قهوة يمني' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @ApiProperty()
  @IsUUID()
  unitId!: string;

  @ApiProperty({ example: '1500.00' })
  @IsNotEmpty()
  @IsString()
  sellingPrice!: string;

  @ApiProperty({ example: '1100.00' })
  @IsNotEmpty()
  @IsString()
  referenceCost!: string;

  @ApiPropertyOptional({ example: '5.000' })
  @IsOptional()
  @IsString()
  reorderLevel?: string;

  @ApiPropertyOptional({
    example: '10.000',
    description: 'Optional opening stock quantity recorded as OPENING_STOCK movement',
  })
  @IsOptional()
  @IsString()
  openingQuantity?: string;

  @ApiPropertyOptional({ example: '1100.00' })
  @IsOptional()
  @IsString()
  openingUnitCost?: string;

  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  openingNote?: string;
}

export class UpdateProductDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  unitId?: string;

  @ApiPropertyOptional({ example: '1500.00' })
  @IsOptional()
  @IsString()
  sellingPrice?: string;

  @ApiPropertyOptional({ example: '1100.00' })
  @IsOptional()
  @IsString()
  referenceCost?: string;

  @ApiPropertyOptional({ example: '5.000' })
  @IsOptional()
  @IsString()
  reorderLevel?: string;
}

export enum PartyTypeDto {
  CUSTOMER = 'CUSTOMER',
  SUPPLIER = 'SUPPLIER',
  BOTH = 'BOTH',
}

export class ListPartiesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: PartyTypeDto })
  @IsOptional()
  @IsString()
  type?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  isActive?: string;
}

export class CreatePartyDto {
  @ApiProperty({ enum: PartyTypeDto })
  @IsEnum(PartyTypeDto)
  partyType!: PartyTypeDto;

  @ApiProperty({ example: 'مؤسسة النور' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ maxLength: 50 })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @ApiPropertyOptional({ maxLength: 150 })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  email?: string;

  @ApiPropertyOptional({ maxLength: 300 })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string;

  @ApiPropertyOptional({ maxLength: 1000 })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

export class UpdatePartyDto {
  @ApiPropertyOptional({ enum: PartyTypeDto })
  @IsOptional()
  @IsEnum(PartyTypeDto)
  partyType?: PartyTypeDto;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  email?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}

export enum OpeningBalanceKindDto {
  RECEIVABLE = 'RECEIVABLE',
  PAYABLE = 'PAYABLE',
}

export class CreatePartyOpeningBalanceDto {
  @ApiProperty({ enum: OpeningBalanceKindDto })
  @IsEnum(OpeningBalanceKindDto)
  kind!: OpeningBalanceKindDto;

  @ApiProperty({ example: '5000.00' })
  @IsNotEmpty()
  @IsString()
  amount!: string;

  @ApiPropertyOptional({ example: '2026-12-25T10:00:00Z' })
  @IsOptional()
  @IsDateString()
  entryDate?: string;

  @ApiProperty({ example: 'رصيد افتتاحي مرحّل من السجلات السابقة' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note!: string;
}
