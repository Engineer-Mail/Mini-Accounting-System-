import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  type PaginatedResult,
} from '../../../../shared/application/dto/pagination.dto.js';
import { Quantity } from '../../../../shared/domain/value-objects/quantity.vo.js';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import type {
  InventoryBalanceView,
  InventoryMovementView,
  InventoryReconciliationRow,
  InventoryReconciliationSummary,
  LowStockItemView,
} from '../../domain/entities/inventory.entities.js';
import type {
  InventoryQueryRepository,
  ListInventoryBalancesFilter,
  ListInventoryMovementsFilter,
  ListLowStockFilter,
} from '../../domain/repositories/inventory.repository.js';
import {
  computeShortfall,
  computeStockValue,
  isLowStock,
} from '../../domain/rules/inventory.rules.js';

@Injectable()
export class PrismaInventoryQueryRepository
  implements InventoryQueryRepository
{
  constructor(private readonly prisma: PrismaService) {}

  private mapBalanceRow(p: {
    id: string;
    code: string;
    name: string;
    categoryId: string | null;
    category: { name: string } | null;
    unitId: string;
    unit: { name: string; allowDecimals: boolean };
    sellingPrice: Prisma.Decimal;
    referenceCost: Prisma.Decimal;
    avgCost: Prisma.Decimal;
    reorderLevel: Prisma.Decimal;
    isActive: boolean;
    inventoryBalance: {
      quantityOnHand: Prisma.Decimal;
      avgUnitCost: Prisma.Decimal;
      hasIncompleteCost: boolean;
      updatedAt: Date;
    } | null;
  }): InventoryBalanceView {
    const qtyStr = p.inventoryBalance
      ? p.inventoryBalance.quantityOnHand.toFixed(3)
      : '0.000';
    const avgCostStr = p.inventoryBalance
      ? p.inventoryBalance.avgUnitCost.toFixed(2)
      : p.avgCost.toFixed(2);
    const reorderStr = p.reorderLevel.toFixed(3);
    const lowStock = isLowStock(qtyStr, reorderStr);
    const outOfStock = Quantity.of(qtyStr).isZero();

    return {
      productId: p.id,
      productCode: p.code,
      productName: p.name,
      categoryId: p.categoryId,
      categoryName: p.category?.name ?? null,
      unitId: p.unitId,
      unitName: p.unit.name,
      allowDecimals: p.unit.allowDecimals,
      sellingPrice: p.sellingPrice.toFixed(2),
      referenceCost: p.referenceCost.toFixed(2),
      avgUnitCost: avgCostStr,
      currentQuantity: qtyStr,
      reorderLevel: reorderStr,
      stockValue: computeStockValue(qtyStr, avgCostStr),
      hasIncompleteCost: p.inventoryBalance?.hasIncompleteCost ?? false,
      isLowStock: lowStock,
      isOutOfStock: outOfStock,
      isActive: p.isActive,
      updatedAt: p.inventoryBalance?.updatedAt.toISOString() ?? null,
    };
  }

  async listBalances(
    filter: ListInventoryBalancesFilter,
  ): Promise<PaginatedResult<InventoryBalanceView>> {
    const where: Prisma.ProductWhereInput = {};
    if (filter.isActive !== undefined) where.isActive = filter.isActive;
    if (filter.categoryId) where.categoryId = filter.categoryId;
    if (filter.search) {
      where.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { code: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    if (filter.lowStockOnly) {
      const all = await this.prisma.product.findMany({
        where,
        include: { unit: true, category: true, inventoryBalance: true },
        orderBy: { name: 'asc' },
      });
      const mapped = all
        .map((p) => this.mapBalanceRow(p))
        .filter((row) => row.isLowStock);
      const total = mapped.length;
      const skip = (filter.page - 1) * filter.limit;
      return {
        items: mapped.slice(skip, skip + filter.limit),
        meta: buildPaginationMeta(filter.page, filter.limit, total),
      };
    }

    const skip = (filter.page - 1) * filter.limit;
    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        include: { unit: true, category: true, inventoryBalance: true },
        orderBy: { name: 'asc' },
        skip,
        take: filter.limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      items: rows.map((p) => this.mapBalanceRow(p)),
      meta: buildPaginationMeta(filter.page, filter.limit, total),
    };
  }

  async getProductStock(
    productId: string,
  ): Promise<InventoryBalanceView | null> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      include: { unit: true, category: true, inventoryBalance: true },
    });
    return product ? this.mapBalanceRow(product) : null;
  }

  async listMovements(
    filter: ListInventoryMovementsFilter,
  ): Promise<PaginatedResult<InventoryMovementView>> {
    const where: Prisma.InventoryMovementWhereInput = {};
    if (filter.productId) where.productId = filter.productId;
    if (filter.movementType) where.movementType = filter.movementType;
    if (filter.sourceType) where.sourceType = filter.sourceType;
    if (filter.from || filter.to) {
      where.movementDate = {};
      if (filter.from) where.movementDate.gte = filter.from;
      if (filter.to) where.movementDate.lte = filter.to;
    }

    const skip = (filter.page - 1) * filter.limit;
    const [rows, total] = await Promise.all([
      this.prisma.inventoryMovement.findMany({
        where,
        include: {
          product: { include: { unit: true } },
        },
        orderBy: [{ movementDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: filter.limit,
      }),
      this.prisma.inventoryMovement.count({ where }),
    ]);

    const actorIds = [...new Set(rows.map((r) => r.createdBy))];
    const actors =
      actorIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, displayName: true },
          })
        : [];
    const actorMap = new Map(actors.map((a) => [a.id, a.displayName]));

    return {
      items: rows.map((m) => ({
        id: m.id,
        productId: m.productId,
        productCode: m.product.code,
        productName: m.product.name,
        unitName: m.product.unit.name,
        movementDate: m.movementDate.toISOString(),
        movementType: m.movementType,
        quantityIn: m.quantityIn.toFixed(3),
        quantityOut: m.quantityOut.toFixed(3),
        unitCost: m.unitCost ? m.unitCost.toFixed(2) : null,
        balanceAfter: m.balanceAfter.toFixed(3),
        sourceType: m.sourceType,
        sourceId: m.sourceId,
        sourceItemId: m.sourceItemId,
        reversalOfId: m.reversalOfId,
        description: m.description,
        createdAt: m.createdAt.toISOString(),
        createdBy: m.createdBy,
        createdByName: actorMap.get(m.createdBy) ?? null,
      })),
      meta: buildPaginationMeta(filter.page, filter.limit, total),
    };
  }

  async listLowStock(
    filter: ListLowStockFilter,
  ): Promise<PaginatedResult<LowStockItemView>> {
    const where: Prisma.ProductWhereInput = { isActive: true };
    if (filter.categoryId) where.categoryId = filter.categoryId;
    if (filter.search) {
      where.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { code: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    const products = await this.prisma.product.findMany({
      where,
      include: { unit: true, category: true, inventoryBalance: true },
      orderBy: { name: 'asc' },
    });

    const lowItems: LowStockItemView[] = [];
    for (const p of products) {
      const currentQty = p.inventoryBalance
        ? p.inventoryBalance.quantityOnHand.toFixed(3)
        : '0.000';
      const reorderLevel = p.reorderLevel.toFixed(3);
      if (!isLowStock(currentQty, reorderLevel)) continue;
      lowItems.push({
        productId: p.id,
        productCode: p.code,
        productName: p.name,
        categoryId: p.categoryId,
        categoryName: p.category?.name ?? null,
        unitName: p.unit.name,
        currentQuantity: currentQty,
        reorderLevel,
        shortfall: computeShortfall(currentQty, reorderLevel),
        status: Quantity.of(currentQty).isZero() ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      });
    }

    // Sort OUT_OF_STOCK first, then by highest shortfall
    lowItems.sort((a, b) => {
      if (a.status !== b.status) {
        return a.status === 'OUT_OF_STOCK' ? -1 : 1;
      }
      return Number(b.shortfall) - Number(a.shortfall);
    });

    const total = lowItems.length;
    const skip = (filter.page - 1) * filter.limit;
    return {
      items: lowItems.slice(skip, skip + filter.limit),
      meta: buildPaginationMeta(filter.page, filter.limit, total),
    };
  }

  async reconcileAll(): Promise<InventoryReconciliationSummary> {
    const [products, grouped] = await Promise.all([
      this.prisma.product.findMany({
        include: { unit: true, inventoryBalance: true },
        orderBy: { code: 'asc' },
      }),
      this.prisma.inventoryMovement.groupBy({
        by: ['productId'],
        _sum: { quantityIn: true, quantityOut: true },
      }),
    ]);

    const ledgerMap = new Map<string, Quantity>();
    for (const g of grouped) {
      const totalIn = Quantity.of(g._sum.quantityIn?.toString() ?? '0');
      const totalOut = Quantity.of(g._sum.quantityOut?.toString() ?? '0');
      ledgerMap.set(g.productId, totalIn.subtract(totalOut));
    }

    const rows: InventoryReconciliationRow[] = products.map((p) => {
      const recorded = Quantity.of(
        p.inventoryBalance?.quantityOnHand.toString() ?? '0',
      );
      const ledger = ledgerMap.get(p.id) ?? Quantity.zero();
      const diff = recorded.subtract(ledger);
      const isReconciled = diff.isZero();
      return {
        productId: p.id,
        productCode: p.code,
        productName: p.name,
        unitName: p.unit.name,
        recordedQuantity: recorded.toString(),
        ledgerQuantity: ledger.toString(),
        difference: diff.toString(),
        isReconciled,
      };
    });

    const discrepancyCount = rows.filter((r) => !r.isReconciled).length;
    return {
      checkedAt: new Date().toISOString(),
      totalProducts: rows.length,
      reconciledCount: rows.length - discrepancyCount,
      discrepancyCount,
      isFullyReconciled: discrepancyCount === 0,
      rows,
    };
  }
}
