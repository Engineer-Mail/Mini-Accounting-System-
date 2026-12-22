import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const REORDER_REGEX = /^\d+(\.\d{1,3})?$/;

export class UpdateStoreSettingsDto {
  @ApiProperty({ example: 'متجر المحاسبة المصغر' })
  @IsString()
  @IsNotEmpty({ message: 'اسم المتجر إلزامي' })
  @MaxLength(200)
  storeName!: string;

  @ApiPropertyOptional({ example: 'YER' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  currencyCode?: string;

  @ApiPropertyOptional({ example: 'ريال يمني' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  currencyName?: string;

  @ApiPropertyOptional({ example: '5.000' })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  @IsString()
  @Matches(REORDER_REGEX, {
    message: 'حد إعادة الطلب يجب أن يكون رقماً غير سالب بحد أقصى 3 منازل عشرية',
  })
  defaultReorderLevel?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowWalkInSales?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(50)
  storePhone?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  storeAddress?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  invoiceFooterNote?: string | null;
}

export class UpdateInvoiceNumberingDto {
  @ApiPropertyOptional({ example: 2026 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2100)
  year?: number;

  @ApiPropertyOptional({ example: 1001 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  salesInvoiceStartNumber?: number;

  @ApiPropertyOptional({ example: 2001 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  purchaseInvoiceStartNumber?: number;

  @ApiPropertyOptional({ example: '5.000' })
  @IsOptional()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  @IsString()
  @Matches(REORDER_REGEX, {
    message: 'حد إعادة الطلب يجب أن يكون رقماً غير سالب بحد أقصى 3 منازل عشرية',
  })
  defaultReorderLevel?: string;
}
