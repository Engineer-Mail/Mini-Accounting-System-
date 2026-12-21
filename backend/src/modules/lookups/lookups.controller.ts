import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { PartyType, Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  normalizePagination,
} from '../../shared/application/dto/pagination.dto.js';
import { PrismaService } from '../../shared/infrastructure/database/prisma.service.js';
import { PermissionCode } from '../identity/domain/enums/permission.enum.js';
import { RequirePermissions } from '../identity/presentation/decorators/require-permissions.decorator.js';

@ApiTags('Lookups')
@ApiBearerAuth()
@Controller()
export class LookupsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('products')
  @RequirePermissions(PermissionCode.PRODUCTS_VIEW)
  @ApiOperation({ summary: 'List products with live stock balance for selectors' })
  async listProducts(
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pag = normalizePagination({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
      search,
    });

    const where: Prisma.ProductWhereInput = {};
    if (isActive === 'true') where.isActive = true;
    else if (isActive === 'false') where.isActive = false;
    if (pag.search) {
      where.OR = [
        { name: { contains: pag.search, mode: 'insensitive' } },
        { code: { contains: pag.search, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { unit: true, category: true, inventoryBalance: true },
        orderBy: { name: 'asc' },
        skip: pag.skip,
        take: pag.limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: rows.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        categoryId: p.categoryId,
        categoryName: p.category?.name ?? null,
        unitId: p.unitId,
        unitName: p.unit.name,
        allowDecimals: p.unit.allowDecimals,
        sellingPrice: p.sellingPrice.toFixed(2),
        referenceCost: p.referenceCost.toFixed(2),
        avgCost: p.avgCost.toFixed(2),
        reorderLevel: p.reorderLevel.toFixed(3),
        currentQuantity: p.inventoryBalance
          ? p.inventoryBalance.quantityOnHand.toFixed(3)
          : '0.000',
        isActive: p.isActive,
      })),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  @Get('parties')
  @RequirePermissions(PermissionCode.PARTIES_VIEW)
  @ApiOperation({ summary: 'List unified parties (customers/suppliers/both)' })
  async listParties(
    @Query('type') type?: string,
    @Query('search') search?: string,
    @Query('isActive') isActive?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const pag = normalizePagination({
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
      search,
    });

    const where: Prisma.PartyWhereInput = {};
    if (isActive === 'true') where.isActive = true;
    else if (isActive === 'false') where.isActive = false;

    const normalizedType = type?.toUpperCase();
    if (normalizedType === 'CUSTOMER') {
      where.partyType = { in: ['CUSTOMER', 'BOTH'] as PartyType[] };
    } else if (normalizedType === 'SUPPLIER') {
      where.partyType = { in: ['SUPPLIER', 'BOTH'] as PartyType[] };
    } else if (normalizedType === 'BOTH') {
      where.partyType = 'BOTH';
    }

    if (pag.search) {
      where.OR = [
        { name: { contains: pag.search, mode: 'insensitive' } },
        { phone: { contains: pag.search, mode: 'insensitive' } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.party.findMany({
        where,
        orderBy: { name: 'asc' },
        skip: pag.skip,
        take: pag.limit,
      }),
      this.prisma.party.count({ where }),
    ]);

    return {
      items: rows.map((p) => ({
        id: p.id,
        partyType: p.partyType,
        name: p.name,
        phone: p.phone,
        email: p.email,
        address: p.address,
        isActive: p.isActive,
      })),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  @Get('cashbox/balance')
  @RequirePermissions(PermissionCode.CASHBOX_VIEW)
  @ApiOperation({ summary: 'Get active cashbox current balance' })
  async getCashboxBalance() {
    const cashbox = await this.prisma.cashbox.findFirst({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
    });
    return cashbox
      ? {
          id: cashbox.id,
          name: cashbox.name,
          openingBalance: cashbox.openingBalance.toFixed(2),
          currentBalance: cashbox.currentBalance.toFixed(2),
          isActive: cashbox.isActive,
        }
      : null;
  }

  @Get('settings/store')
  @RequirePermissions(PermissionCode.SETTINGS_VIEW)
  @ApiOperation({ summary: 'Get store settings for invoices and print headers' })
  async getStoreSettings() {
    const settings = await this.prisma.storeSettings.findFirst();
    return settings
      ? {
          id: settings.id,
          storeName: settings.storeName,
          currencyCode: settings.currencyCode,
          currencyName: settings.currencyName,
          defaultReorderLevel: settings.defaultReorderLevel.toFixed(3),
          allowWalkInSales: settings.allowWalkInSales,
          storePhone: settings.storePhone,
          storeAddress: settings.storeAddress,
          invoiceFooterNote: settings.invoiceFooterNote,
        }
      : null;
  }
}
