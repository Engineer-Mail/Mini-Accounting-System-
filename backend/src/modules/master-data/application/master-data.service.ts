import { Inject, Injectable } from '@nestjs/common';
import type { PartyType, Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  normalizePagination,
} from '../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';
import { Quantity } from '../../../shared/domain/value-objects/quantity.vo.js';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service.js';
import { PartyLedgerService } from '../../debts/application/party-ledger.service.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../identity/application/ports/audit-writer.port.js';
import { InventoryLedgerService } from '../../inventory/application/inventory-ledger.service.js';
import type {
  CreateCategoryDto,
  CreatePartyDto,
  CreatePartyOpeningBalanceDto,
  CreateProductDto,
  CreateUnitDto,
  ListPartiesQueryDto,
  ListProductsQueryDto,
  UpdateCategoryDto,
  UpdatePartyDto,
  UpdateProductDto,
  UpdateUnitDto,
} from '../presentation/dto/master-data.dto.js';

@Injectable()
export class MasterDataService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventoryLedger: InventoryLedgerService,
    private readonly partyLedger: PartyLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  // ==================== CATEGORIES ====================

  async listCategories(includeInactive = true) {
    const rows = await this.prisma.category.findMany({
      where: includeInactive ? undefined : { isActive: true },
      include: { _count: { select: { products: true } } },
      orderBy: { name: 'asc' },
    });
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      isActive: c.isActive,
      productsCount: c._count.products,
      createdAt: c.createdAt.toISOString(),
    }));
  }

  async getCategory(id: string) {
    const c = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    });
    if (!c) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على التصنيف',
        404,
      );
    }
    return {
      id: c.id,
      name: c.name,
      description: c.description,
      isActive: c.isActive,
      productsCount: c._count.products,
      createdAt: c.createdAt.toISOString(),
    };
  }

  async createCategory(
    dto: CreateCategoryDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const name = dto.name.trim();
    const exists = await this.prisma.category.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (exists) {
      throw new DomainError(
        ErrorCode.DUPLICATE_CATEGORY,
        'اسم التصنيف موجود مسبقاً',
        409,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.category.create({
        data: {
          name,
          description: dto.description?.trim() || null,
          isActive: true,
          createdBy: actorUserId,
        },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: 'CATEGORY_CREATED',
          entityType: 'Category',
          entityId: created.id,
          afterData: { name: created.name },
          requestId,
        },
        tx,
      );
      return {
        id: created.id,
        name: created.name,
        description: created.description,
        isActive: created.isActive,
        productsCount: 0,
      };
    });
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.category.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على التصنيف',
        404,
      );
    }
    const nextName = dto.name?.trim();
    if (nextName && nextName.toLowerCase() !== current.name.toLowerCase()) {
      const dup = await this.prisma.category.findFirst({
        where: { name: { equals: nextName, mode: 'insensitive' }, NOT: { id } },
      });
      if (dup) {
        throw new DomainError(
          ErrorCode.DUPLICATE_CATEGORY,
          'اسم التصنيف موجود مسبقاً',
          409,
        );
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: {
          name: nextName ?? undefined,
          description:
            dto.description !== undefined
              ? dto.description?.trim() || null
              : undefined,
          updatedBy: actorUserId,
        },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: 'CATEGORY_UPDATED',
          entityType: 'Category',
          entityId: id,
          beforeData: { name: current.name, description: current.description },
          afterData: { name: updated.name, description: updated.description },
          requestId,
        },
        tx,
      );
      return {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        isActive: updated.isActive,
      };
    });
  }

  async setCategoryStatus(
    id: string,
    isActive: boolean,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.category.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على التصنيف',
        404,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: { isActive, updatedBy: actorUserId },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: isActive ? 'CATEGORY_ACTIVATED' : 'CATEGORY_DEACTIVATED',
          entityType: 'Category',
          entityId: id,
          beforeData: { isActive: current.isActive },
          afterData: { isActive },
          requestId,
        },
        tx,
      );
      return { id: updated.id, name: updated.name, isActive: updated.isActive };
    });
  }

  // ==================== UNITS ====================

  async listUnits(includeInactive = true) {
    const rows = await this.prisma.unit.findMany({
      where: includeInactive ? undefined : { isActive: true },
      include: { _count: { select: { products: true } } },
      orderBy: { name: 'asc' },
    });
    return rows.map((u) => ({
      id: u.id,
      name: u.name,
      symbol: u.symbol,
      allowDecimals: u.allowDecimals,
      isActive: u.isActive,
      productsCount: u._count.products,
    }));
  }

  async createUnit(
    dto: CreateUnitDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const name = dto.name.trim();
    const exists = await this.prisma.unit.findFirst({
      where: { name: { equals: name, mode: 'insensitive' } },
    });
    if (exists) {
      throw new DomainError(
        ErrorCode.DUPLICATE_UNIT,
        'اسم وحدة القياس موجود مسبقاً',
        409,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.unit.create({
        data: {
          name,
          symbol: dto.symbol?.trim() || null,
          allowDecimals: dto.allowDecimals ?? true,
          isActive: true,
          createdBy: actorUserId,
        },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: 'UNIT_CREATED',
          entityType: 'Unit',
          entityId: created.id,
          afterData: { name: created.name, allowDecimals: created.allowDecimals },
          requestId,
        },
        tx,
      );
      return {
        id: created.id,
        name: created.name,
        symbol: created.symbol,
        allowDecimals: created.allowDecimals,
        isActive: created.isActive,
        productsCount: 0,
      };
    });
  }

  async updateUnit(
    id: string,
    dto: UpdateUnitDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.unit.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على وحدة القياس',
        404,
      );
    }
    const nextName = dto.name?.trim();
    if (nextName && nextName.toLowerCase() !== current.name.toLowerCase()) {
      const dup = await this.prisma.unit.findFirst({
        where: { name: { equals: nextName, mode: 'insensitive' }, NOT: { id } },
      });
      if (dup) {
        throw new DomainError(
          ErrorCode.DUPLICATE_UNIT,
          'اسم وحدة القياس موجود مسبقاً',
          409,
        );
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.unit.update({
        where: { id },
        data: {
          name: nextName ?? undefined,
          symbol:
            dto.symbol !== undefined ? dto.symbol?.trim() || null : undefined,
          allowDecimals: dto.allowDecimals ?? undefined,
          updatedBy: actorUserId,
        },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: 'UNIT_UPDATED',
          entityType: 'Unit',
          entityId: id,
          afterData: { name: updated.name, allowDecimals: updated.allowDecimals },
          requestId,
        },
        tx,
      );
      return {
        id: updated.id,
        name: updated.name,
        symbol: updated.symbol,
        allowDecimals: updated.allowDecimals,
        isActive: updated.isActive,
      };
    });
  }

  async setUnitStatus(
    id: string,
    isActive: boolean,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.unit.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على وحدة القياس',
        404,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.unit.update({
        where: { id },
        data: { isActive, updatedBy: actorUserId },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: isActive ? 'UNIT_ACTIVATED' : 'UNIT_DEACTIVATED',
          entityType: 'Unit',
          entityId: id,
          beforeData: { isActive: current.isActive },
          afterData: { isActive },
          requestId,
        },
        tx,
      );
      return { id: updated.id, name: updated.name, isActive: updated.isActive };
    });
  }

  // ==================== PRODUCTS ====================

  private mapProduct(p: {
    id: string;
    code: string;
    name: string;
    categoryId: string | null;
    category: { name: string } | null;
    unitId: string;
    unit: { name: string; symbol: string | null; allowDecimals: boolean };
    sellingPrice: Prisma.Decimal;
    referenceCost: Prisma.Decimal;
    avgCost: Prisma.Decimal;
    reorderLevel: Prisma.Decimal;
    isActive: boolean;
    createdAt: Date;
    inventoryBalance: { quantityOnHand: Prisma.Decimal; avgUnitCost: Prisma.Decimal } | null;
  }) {
    const currentQty = Quantity.of(
      p.inventoryBalance?.quantityOnHand.toString() ?? '0',
    );
    const reorder = Quantity.of(p.reorderLevel.toString());
    return {
      id: p.id,
      code: p.code,
      name: p.name,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      unitId: p.unitId,
      unitName: p.unit.name,
      unitSymbol: p.unit.symbol,
      allowDecimals: p.unit.allowDecimals,
      sellingPrice: p.sellingPrice.toFixed(2),
      referenceCost: p.referenceCost.toFixed(2),
      avgCost: p.avgCost.toFixed(2),
      reorderLevel: reorder.toString(),
      currentQuantity: currentQty.toString(),
      isLowStock: currentQty.lte(reorder),
      isActive: p.isActive,
      createdAt: p.createdAt.toISOString(),
    };
  }

  async listProducts(query: ListProductsQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.ProductWhereInput = {};
    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.isActive === 'true') where.isActive = true;
    else if (query.isActive === 'false') where.isActive = false;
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

    let items = rows.map((p) => this.mapProduct(p));
    if (query.lowStockOnly === 'true') {
      items = items.filter((item) => item.isLowStock);
    }

    return {
      items,
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getProduct(id: string) {
    const p = await this.prisma.product.findUnique({
      where: { id },
      include: { unit: true, category: true, inventoryBalance: true },
    });
    if (!p) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على المنتج',
        404,
      );
    }
    return this.mapProduct(p);
  }

  async createProduct(
    dto: CreateProductDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const code = dto.code.trim();
    const name = dto.name.trim();
    const sellingPrice = Money.of(dto.sellingPrice);
    const referenceCost = Money.of(dto.referenceCost);
    if (sellingPrice.isNegative() || referenceCost.isNegative()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'سعر البيع والتكلفة المرجعية لا يمكن أن يكونا سالبين',
        422,
      );
    }

    const exists = await this.prisma.product.findFirst({
      where: { code: { equals: code, mode: 'insensitive' } },
    });
    if (exists) {
      throw new DomainError(
        ErrorCode.DUPLICATE_PRODUCT_CODE,
        'رمز المنتج مستخدم مسبقاً',
        409,
      );
    }

    const openingQty =
      dto.openingQuantity !== undefined && dto.openingQuantity !== ''
        ? Quantity.of(dto.openingQuantity)
        : Quantity.zero();
    if (openingQty.isNegative()) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'الكمية الافتتاحية لا يمكن أن تكون سالبة',
        422,
      );
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const unit = await tx.unit.findUnique({ where: { id: dto.unitId } });
      if (!unit) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'وحدة القياس غير موجودة',
          422,
        );
      }
      if (dto.categoryId) {
        const cat = await tx.category.findUnique({
          where: { id: dto.categoryId },
        });
        if (!cat) {
          throw new DomainError(
            ErrorCode.RESOURCE_NOT_FOUND,
            'التصنيف المحدد غير موجود',
            422,
          );
        }
      }

      const settings = await tx.storeSettings.findFirst();
      const reorderLevel =
        dto.reorderLevel !== undefined && dto.reorderLevel !== ''
          ? Quantity.of(dto.reorderLevel)
          : Quantity.of(settings?.defaultReorderLevel.toString() ?? '5');
      if (reorderLevel.isNegative()) {
        throw new DomainError(
          ErrorCode.INVALID_QUANTITY,
          'حد إعادة الطلب لا يمكن أن يكون سالباً',
          422,
        );
      }

      const product = await tx.product.create({
        data: {
          code,
          name,
          categoryId: dto.categoryId ?? null,
          unitId: dto.unitId,
          sellingPrice: sellingPrice.toString(),
          referenceCost: referenceCost.toString(),
          avgCost: openingQty.isPositive() && dto.openingUnitCost
            ? Money.of(dto.openingUnitCost).toString()
            : referenceCost.toString(),
          reorderLevel: reorderLevel.toString(),
          isActive: true,
          createdBy: actorUserId,
        },
      });

      await tx.inventoryBalance.create({
        data: {
          productId: product.id,
          quantityOnHand: '0.000',
          avgUnitCost: '0.00',
          hasIncompleteCost: false,
        },
      });

      if (openingQty.isPositive()) {
        const openingCost =
          dto.openingUnitCost !== undefined && dto.openingUnitCost !== ''
            ? dto.openingUnitCost
            : referenceCost.toString();

        await this.inventoryLedger.applyMovement(tx, {
          productId: product.id,
          movementDate: new Date(),
          movementType: 'OPENING_STOCK',
          quantityIn: openingQty.toString(),
          unitCost: openingCost,
          sourceType: 'OPENING_STOCK',
          sourceId: product.id,
          description:
            dto.openingNote?.trim() || `رصيد افتتاحي للمنتج ${product.code}`,
          createdBy: actorUserId,
        });
      }

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PRODUCT_CREATED',
          entityType: 'Product',
          entityId: product.id,
          afterData: {
            code: product.code,
            name: product.name,
            sellingPrice: sellingPrice.toString(),
            openingQuantity: openingQty.toString(),
          },
          requestId,
        },
        tx,
      );

      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: { unit: true, category: true, inventoryBalance: true },
      });
    });

    return this.mapProduct(created);
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.product.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على المنتج',
        404,
      );
    }

    const nextCode = dto.code?.trim();
    if (nextCode && nextCode.toLowerCase() !== current.code.toLowerCase()) {
      const dup = await this.prisma.product.findFirst({
        where: { code: { equals: nextCode, mode: 'insensitive' }, NOT: { id } },
      });
      if (dup) {
        throw new DomainError(
          ErrorCode.DUPLICATE_PRODUCT_CODE,
          'رمز المنتج مستخدم مسبقاً',
          409,
        );
      }
    }

    const sellingPrice =
      dto.sellingPrice !== undefined ? Money.of(dto.sellingPrice) : undefined;
    const referenceCost =
      dto.referenceCost !== undefined ? Money.of(dto.referenceCost) : undefined;
    const reorderLevel =
      dto.reorderLevel !== undefined
        ? Quantity.of(dto.reorderLevel)
        : undefined;

    if (sellingPrice?.isNegative() || referenceCost?.isNegative()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'سعر البيع والتكلفة لا يمكن أن يكونا سالبين',
        422,
      );
    }
    if (reorderLevel?.isNegative()) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'حد إعادة الطلب لا يمكن أن يكون سالباً',
        422,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const p = await tx.product.update({
        where: { id },
        data: {
          code: nextCode ?? undefined,
          name: dto.name?.trim() ?? undefined,
          categoryId:
            dto.categoryId !== undefined ? dto.categoryId : undefined,
          unitId: dto.unitId ?? undefined,
          sellingPrice: sellingPrice?.toString(),
          referenceCost: referenceCost?.toString(),
          reorderLevel: reorderLevel?.toString(),
          updatedBy: actorUserId,
        },
        include: { unit: true, category: true, inventoryBalance: true },
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PRODUCT_UPDATED',
          entityType: 'Product',
          entityId: id,
          beforeData: {
            code: current.code,
            name: current.name,
            sellingPrice: current.sellingPrice.toFixed(2),
          },
          afterData: {
            code: p.code,
            name: p.name,
            sellingPrice: p.sellingPrice.toFixed(2),
          },
          requestId,
        },
        tx,
      );
      return p;
    });

    return this.mapProduct(updated);
  }

  async setProductStatus(
    id: string,
    isActive: boolean,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.product.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على المنتج',
        404,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id },
        data: { isActive, updatedBy: actorUserId },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: isActive ? 'PRODUCT_ACTIVATED' : 'PRODUCT_DEACTIVATED',
          entityType: 'Product',
          entityId: id,
          beforeData: { isActive: current.isActive },
          afterData: { isActive },
          requestId,
        },
        tx,
      );
      return { id: updated.id, code: updated.code, isActive: updated.isActive };
    });
  }

  // ==================== UNIFIED PARTIES ====================

  async listParties(query: ListPartiesQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.PartyWhereInput = {};

    if (query.isActive === 'true') where.isActive = true;
    else if (query.isActive === 'false') where.isActive = false;

    const normalizedType = query.type?.toUpperCase();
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

    const partyIds = rows.map((r) => r.id);
    const grouped =
      partyIds.length > 0
        ? await this.prisma.partyLedgerEntry.groupBy({
            by: ['partyId'],
            where: { partyId: { in: partyIds } },
            _sum: { receivableDelta: true, payableDelta: true },
          })
        : [];
    const balanceMap = new Map(
      grouped.map((g) => {
        const receivable = Money.of(g._sum.receivableDelta?.toString() ?? '0');
        const payable = Money.of(g._sum.payableDelta?.toString() ?? '0');
        return [
          g.partyId,
          {
            receivable: receivable.toString(),
            payable: payable.toString(),
            net: receivable.subtract(payable).toString(),
          },
        ];
      }),
    );

    return {
      items: rows.map((p) => {
        const bal = balanceMap.get(p.id) ?? {
          receivable: '0.00',
          payable: '0.00',
          net: '0.00',
        };
        return {
          id: p.id,
          partyType: p.partyType,
          name: p.name,
          phone: p.phone,
          email: p.email,
          address: p.address,
          notes: p.notes,
          isActive: p.isActive,
          receivableBalance: bal.receivable,
          payableBalance: bal.payable,
          netBalance: bal.net,
          createdAt: p.createdAt.toISOString(),
        };
      }),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getParty(id: string) {
    const p = await this.prisma.party.findUnique({ where: { id } });
    if (!p) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الطرف',
        404,
      );
    }
    const bal = await this.partyLedger.getPartyBalance(this.prisma, id);
    return {
      id: p.id,
      partyType: p.partyType,
      name: p.name,
      phone: p.phone,
      email: p.email,
      address: p.address,
      notes: p.notes,
      isActive: p.isActive,
      receivableBalance: bal.receivable,
      payableBalance: bal.payable,
      netBalance: bal.net,
      createdAt: p.createdAt.toISOString(),
    };
  }

  async createParty(
    dto: CreatePartyDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.party.create({
        data: {
          partyType: dto.partyType,
          name: dto.name.trim(),
          phone: dto.phone?.trim() || null,
          email: dto.email?.trim() || null,
          address: dto.address?.trim() || null,
          notes: dto.notes?.trim() || null,
          isActive: true,
          createdBy: actorUserId,
        },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PARTY_CREATED',
          entityType: 'Party',
          entityId: created.id,
          afterData: { name: created.name, partyType: created.partyType },
          requestId,
        },
        tx,
      );
      return {
        id: created.id,
        partyType: created.partyType,
        name: created.name,
        phone: created.phone,
        email: created.email,
        address: created.address,
        notes: created.notes,
        isActive: created.isActive,
        receivableBalance: '0.00',
        payableBalance: '0.00',
        netBalance: '0.00',
      };
    });
  }

  async updateParty(
    id: string,
    dto: UpdatePartyDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.party.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الطرف',
        404,
      );
    }

    // Prevent removing CUSTOMER/SUPPLIER role when existing invoices depend on it
    if (dto.partyType && dto.partyType !== current.partyType) {
      if (dto.partyType === 'SUPPLIER') {
        const salesCount = await this.prisma.salesInvoice.count({
          where: { customerId: id },
        });
        if (salesCount > 0) {
          throw new DomainError(
            ErrorCode.RESOURCE_IN_USE,
            'لا يمكن إزالة صفة العميل لوجود فواتير بيع مرتبطة بهذا الطرف',
            409,
          );
        }
      }
      if (dto.partyType === 'CUSTOMER') {
        const purchasesCount = await this.prisma.purchaseInvoice.count({
          where: { supplierId: id },
        });
        if (purchasesCount > 0) {
          throw new DomainError(
            ErrorCode.RESOURCE_IN_USE,
            'لا يمكن إزالة صفة المورد لوجود فواتير شراء مرتبطة بهذا الطرف',
            409,
          );
        }
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.party.update({
        where: { id },
        data: {
          partyType: dto.partyType ?? undefined,
          name: dto.name?.trim() ?? undefined,
          phone:
            dto.phone !== undefined ? dto.phone?.trim() || null : undefined,
          email:
            dto.email !== undefined ? dto.email?.trim() || null : undefined,
          address:
            dto.address !== undefined ? dto.address?.trim() || null : undefined,
          notes:
            dto.notes !== undefined ? dto.notes?.trim() || null : undefined,
          updatedBy: actorUserId,
        },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PARTY_UPDATED',
          entityType: 'Party',
          entityId: id,
          beforeData: { name: current.name, partyType: current.partyType },
          afterData: { name: updated.name, partyType: updated.partyType },
          requestId,
        },
        tx,
      );
      return updated;
    });
  }

  async setPartyStatus(
    id: string,
    isActive: boolean,
    actorUserId: string,
    requestId: string | null,
  ) {
    const current = await this.prisma.party.findUnique({ where: { id } });
    if (!current) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الطرف',
        404,
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.party.update({
        where: { id },
        data: { isActive, updatedBy: actorUserId },
      });
      await this.auditWriter.write(
        {
          actorUserId,
          action: isActive ? 'PARTY_ACTIVATED' : 'PARTY_DEACTIVATED',
          entityType: 'Party',
          entityId: id,
          beforeData: { isActive: current.isActive },
          afterData: { isActive },
          requestId,
        },
        tx,
      );
      return { id: updated.id, name: updated.name, isActive: updated.isActive };
    });
  }

  /**
   * Documented opening balance for a party (AL-028):
   * Affects party ledger ONLY — does NOT create cashbox or stock movements.
   */
  async postPartyOpeningBalance(
    id: string,
    dto: CreatePartyOpeningBalanceDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const amount = Money.of(dto.amount);
    if (!amount.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'مبلغ الرصيد الافتتاحي يجب أن يكون أكبر من صفر',
        422,
      );
    }
    const note = dto.note.trim();
    if (!note) {
      throw new DomainError(
        ErrorCode.VALIDATION_ERROR,
        'البيان / المرجع مطلوب للرصيد الافتتاحي',
        422,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const party = await tx.party.findUnique({ where: { id } });
      if (!party) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على الطرف',
          404,
        );
      }

      if (
        dto.kind === 'RECEIVABLE' &&
        party.partyType !== 'CUSTOMER' &&
        party.partyType !== 'BOTH'
      ) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'لا يمكن تسجيل رصيد عميل افتتاحي لطرف مصنف كمورد فقط',
          422,
        );
      }
      if (
        dto.kind === 'PAYABLE' &&
        party.partyType !== 'SUPPLIER' &&
        party.partyType !== 'BOTH'
      ) {
        throw new DomainError(
          ErrorCode.VALIDATION_ERROR,
          'لا يمكن تسجيل رصيد مورد افتتاحي لطرف مصنف كعميل فقط',
          422,
        );
      }

      const entryDate = dto.entryDate ? new Date(dto.entryDate) : new Date();
      const entryType =
        dto.kind === 'RECEIVABLE' ? 'OPENING_RECEIVABLE' : 'OPENING_PAYABLE';

      const entryId = await this.partyLedger.postEntry(tx, {
        partyId: id,
        entryDate,
        entryType,
        receivableDelta:
          dto.kind === 'RECEIVABLE' ? amount : Money.zero(),
        payableDelta: dto.kind === 'PAYABLE' ? amount : Money.zero(),
        sourceType: 'OPENING_BALANCE',
        sourceId: id,
        description: note,
        createdBy: actorUserId,
      });

      const balance = await this.partyLedger.getPartyBalance(tx, id);

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'PARTY_OPENING_BALANCE_POSTED',
          entityType: 'Party',
          entityId: id,
          afterData: {
            entryId,
            kind: dto.kind,
            amount: amount.toString(),
          },
          reason: note,
          requestId,
        },
        tx,
      );

      return {
        entryId,
        partyId: id,
        kind: dto.kind,
        amount: amount.toString(),
        receivableBalance: balance.receivable,
        payableBalance: balance.payable,
        netBalance: balance.net,
      };
    });
  }
}
