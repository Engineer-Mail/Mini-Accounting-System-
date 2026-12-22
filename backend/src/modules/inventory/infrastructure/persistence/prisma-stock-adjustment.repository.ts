import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  type PaginatedResult,
} from '../../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../../shared/domain/value-objects/money.vo.js';
import { Quantity } from '../../../../shared/domain/value-objects/quantity.vo.js';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import { SequenceService } from '../../../../shared/infrastructure/database/sequence.service.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../../identity/application/ports/audit-writer.port.js';
import { InventoryLedgerService } from '../../application/inventory-ledger.service.js';
import type { StockAdjustmentView } from '../../domain/entities/inventory.entities.js';
import type {
  ListStockAdjustmentsFilter,
  SaveStockAdjustmentInput,
  StockAdjustmentRepository,
} from '../../domain/repositories/inventory.repository.js';
import {
  assertAdjustmentCancellable,
  assertAdjustmentEditable,
  assertAdjustmentPostable,
  validateAdjustmentLines,
  validateAdjustmentReason,
  validateCancellationReason,
  type ProductUnitConstraint,
} from '../../domain/rules/inventory.rules.js';

const ADJUSTMENT_INCLUDE = {
  items: {
    include: {
      product: { include: { unit: true } },
    },
    orderBy: { id: 'asc' as const },
  },
} satisfies Prisma.StockAdjustmentInclude;

type AdjustmentWithRelations = Prisma.StockAdjustmentGetPayload<{
  include: typeof ADJUSTMENT_INCLUDE;
}>;

@Injectable()
export class PrismaStockAdjustmentRepository
  implements StockAdjustmentRepository
{
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequences: SequenceService,
    private readonly inventoryLedger: InventoryLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  private async mapAdjustment(
    adj: AdjustmentWithRelations,
    actorMap?: Map<string, string>,
  ): Promise<StockAdjustmentView> {
    let resolvedActors = actorMap;
    if (!resolvedActors) {
      const ids = [adj.createdBy, adj.postedBy].filter(
        (id): id is string => Boolean(id),
      );
      const users =
        ids.length > 0
          ? await this.prisma.user.findMany({
              where: { id: { in: ids } },
              select: { id: true, displayName: true },
            })
          : [];
      resolvedActors = new Map(users.map((u) => [u.id, u.displayName]));
    }

    return {
      id: adj.id,
      adjustmentNumber: adj.adjustmentNumber,
      adjustmentDate: adj.adjustmentDate.toISOString(),
      reason: adj.reason,
      status: adj.status,
      createdAt: adj.createdAt.toISOString(),
      createdBy: adj.createdBy,
      createdByName: resolvedActors.get(adj.createdBy) ?? null,
      postedAt: adj.postedAt?.toISOString() ?? null,
      postedBy: adj.postedBy,
      postedByName: adj.postedBy
        ? (resolvedActors.get(adj.postedBy) ?? null)
        : null,
      cancelledAt: adj.cancelledAt?.toISOString() ?? null,
      cancelledBy: adj.cancelledBy,
      cancellationReason: adj.cancellationReason,
      items: adj.items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productCode: item.product.code,
        productName: item.product.name,
        unitName: item.product.unit.name,
        direction: item.direction,
        quantity: item.quantity.toFixed(3),
        unitCost: item.unitCost ? item.unitCost.toFixed(2) : null,
        quantityBefore: item.quantityBefore
          ? item.quantityBefore.toFixed(3)
          : null,
        quantityAfter: item.quantityAfter
          ? item.quantityAfter.toFixed(3)
          : null,
        inventoryMovementId: item.inventoryMovementId,
      })),
    };
  }

  private async loadProductConstraints(
    tx: Prisma.TransactionClient,
    productIds: string[],
  ): Promise<Map<string, ProductUnitConstraint>> {
    const uniqueIds = [...new Set(productIds)];
    const products = await tx.product.findMany({
      where: { id: { in: uniqueIds } },
      include: { unit: true },
    });
    return new Map(
      products.map((p) => [
        p.id,
        {
          productId: p.id,
          productName: p.name,
          allowDecimals: p.unit.allowDecimals,
          isActive: p.isActive,
        },
      ]),
    );
  }

  async list(
    filter: ListStockAdjustmentsFilter,
  ): Promise<PaginatedResult<StockAdjustmentView>> {
    const where: Prisma.StockAdjustmentWhereInput = {};
    if (filter.status) where.status = filter.status;
    if (filter.from || filter.to) {
      where.adjustmentDate = {};
      if (filter.from) where.adjustmentDate.gte = filter.from;
      if (filter.to) where.adjustmentDate.lte = filter.to;
    }
    if (filter.search) {
      where.OR = [
        { adjustmentNumber: { contains: filter.search, mode: 'insensitive' } },
        { reason: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    const skip = (filter.page - 1) * filter.limit;
    const [rows, total] = await Promise.all([
      this.prisma.stockAdjustment.findMany({
        where,
        include: ADJUSTMENT_INCLUDE,
        orderBy: [{ adjustmentDate: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: filter.limit,
      }),
      this.prisma.stockAdjustment.count({ where }),
    ]);

    const actorIds = [
      ...new Set(
        rows
          .flatMap((r) => [r.createdBy, r.postedBy])
          .filter((id): id is string => Boolean(id)),
      ),
    ];
    const users =
      actorIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, displayName: true },
          })
        : [];
    const actorMap = new Map(users.map((u) => [u.id, u.displayName]));

    const items = await Promise.all(
      rows.map((r) => this.mapAdjustment(r, actorMap)),
    );
    return {
      items,
      meta: buildPaginationMeta(filter.page, filter.limit, total),
    };
  }

  async getById(id: string): Promise<StockAdjustmentView | null> {
    const found = await this.prisma.stockAdjustment.findUnique({
      where: { id },
      include: ADJUSTMENT_INCLUDE,
    });
    return found ? this.mapAdjustment(found) : null;
  }

  async createDraft(
    input: SaveStockAdjustmentInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView> {
    const cleanReason = validateAdjustmentReason(input.reason);

    const created = await this.prisma.$transaction(async (tx) => {
      const productsMap = await this.loadProductConstraints(
        tx,
        input.items.map((i) => i.productId),
      );
      validateAdjustmentLines(input.items, productsMap);

      const adjustmentNumber = await this.sequences.nextNumber(
        tx,
        'ADJUSTMENT',
        input.adjustmentDate,
      );

      const saved = await tx.stockAdjustment.create({
        data: {
          adjustmentNumber,
          adjustmentDate: input.adjustmentDate,
          reason: cleanReason,
          status: 'DRAFT',
          createdBy: actorUserId,
          items: {
            create: input.items.map((item) => ({
              productId: item.productId,
              direction: item.direction,
              quantity: Quantity.of(item.quantity).toString(),
              unitCost:
                item.unitCost !== undefined &&
                item.unitCost !== null &&
                item.unitCost !== ''
                  ? Money.of(item.unitCost).toString()
                  : null,
            })),
          },
        },
        include: ADJUSTMENT_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'STOCK_ADJUSTMENT_DRAFT_CREATED',
          entityType: 'StockAdjustment',
          entityId: saved.id,
          afterData: {
            adjustmentNumber: saved.adjustmentNumber,
            reason: saved.reason,
            itemCount: saved.items.length,
          },
          reason: cleanReason,
          requestId,
        },
        tx,
      );

      return saved;
    });

    return this.mapAdjustment(created);
  }

  async updateDraft(
    id: string,
    input: SaveStockAdjustmentInput,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView> {
    const cleanReason = validateAdjustmentReason(input.reason);

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.stockAdjustment.findUnique({
        where: { id },
        include: ADJUSTMENT_INCLUDE,
      });
      if (!existing) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على تسوية المخزون المطلوبة',
          404,
        );
      }
      assertAdjustmentEditable(existing.status);

      const productsMap = await this.loadProductConstraints(
        tx,
        input.items.map((i) => i.productId),
      );
      validateAdjustmentLines(input.items, productsMap);

      await tx.stockAdjustmentItem.deleteMany({
        where: { stockAdjustmentId: id },
      });

      const saved = await tx.stockAdjustment.update({
        where: { id },
        data: {
          adjustmentDate: input.adjustmentDate,
          reason: cleanReason,
          updatedBy: actorUserId,
          items: {
            create: input.items.map((item) => ({
              productId: item.productId,
              direction: item.direction,
              quantity: Quantity.of(item.quantity).toString(),
              unitCost:
                item.unitCost !== undefined &&
                item.unitCost !== null &&
                item.unitCost !== ''
                  ? Money.of(item.unitCost).toString()
                  : null,
            })),
          },
        },
        include: ADJUSTMENT_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'STOCK_ADJUSTMENT_DRAFT_UPDATED',
          entityType: 'StockAdjustment',
          entityId: saved.id,
          beforeData: {
            reason: existing.reason,
            itemCount: existing.items.length,
          },
          afterData: {
            reason: saved.reason,
            itemCount: saved.items.length,
          },
          reason: cleanReason,
          requestId,
        },
        tx,
      );

      return saved;
    });

    return this.mapAdjustment(updated);
  }

  async post(
    id: string,
    actorUserId: string,
    requestId: string | null,
    idempotencyKey?: string,
  ): Promise<StockAdjustmentView> {
    const trimmedKey = idempotencyKey?.trim() || undefined;

    if (trimmedKey) {
      const byKey = await this.prisma.stockAdjustment.findUnique({
        where: { idempotencyKey: trimmedKey },
        include: ADJUSTMENT_INCLUDE,
      });
      if (byKey && byKey.id === id && byKey.status === 'POSTED') {
        return this.mapAdjustment(byKey);
      }
    }

    const posted = await this.prisma.$transaction(async (tx) => {
      // Lock the adjustment row FOR UPDATE to prevent double posting
      await tx.$queryRaw`
        SELECT "id" FROM "stock_adjustments" WHERE "id" = ${id}::uuid FOR UPDATE
      `;

      const adj = await tx.stockAdjustment.findUnique({
        where: { id },
        include: ADJUSTMENT_INCLUDE,
      });
      if (!adj) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على تسوية المخزون المطلوبة',
          404,
        );
      }

      if (trimmedKey && adj.idempotencyKey === trimmedKey && adj.status === 'POSTED') {
        return adj;
      }

      assertAdjustmentPostable(adj.status);
      const cleanReason = validateAdjustmentReason(adj.reason);

      const productsMap = await this.loadProductConstraints(
        tx,
        adj.items.map((i) => i.productId),
      );
      validateAdjustmentLines(
        adj.items.map((i) => ({
          productId: i.productId,
          direction: i.direction,
          quantity: i.quantity.toString(),
          unitCost: i.unitCost?.toString() ?? null,
        })),
        productsMap,
      );

      // Lock all involved product balances in deterministic ascending order
      await this.inventoryLedger.lockBalances(
        tx,
        adj.items.map((i) => i.productId),
      );

      const now = new Date();
      for (const item of adj.items) {
        const balance = await tx.inventoryBalance.findUniqueOrThrow({
          where: { productId: item.productId },
        });
        const qtyBefore = Quantity.of(balance.quantityOnHand.toString());

        const isIncrease = item.direction === 'INCREASE';
        const resolvedUnitCost = isIncrease
          ? (item.unitCost?.toString() ??
            item.product.referenceCost.toString())
          : null;

        const movement = await this.inventoryLedger.applyMovement(tx, {
          productId: item.productId,
          movementDate: adj.adjustmentDate,
          movementType: isIncrease ? 'ADJUSTMENT_IN' : 'ADJUSTMENT_OUT',
          quantityIn: isIncrease ? item.quantity.toString() : '0',
          quantityOut: isIncrease ? '0' : item.quantity.toString(),
          unitCost: resolvedUnitCost,
          sourceType: 'STOCK_ADJUSTMENT',
          sourceId: adj.id,
          sourceItemId: item.id,
          description: `تسوية مخزون ${adj.adjustmentNumber}: ${cleanReason}`,
          createdBy: actorUserId,
        });

        await tx.stockAdjustmentItem.update({
          where: { id: item.id },
          data: {
            quantityBefore: qtyBefore.toString(),
            quantityAfter: movement.balanceAfter,
            inventoryMovementId: movement.movementId,
          },
        });
      }

      const saved = await tx.stockAdjustment.update({
        where: { id: adj.id },
        data: {
          status: 'POSTED',
          postedAt: now,
          postedBy: actorUserId,
          idempotencyKey: trimmedKey ?? adj.idempotencyKey,
        },
        include: ADJUSTMENT_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'STOCK_ADJUSTMENT_POSTED',
          entityType: 'StockAdjustment',
          entityId: saved.id,
          afterData: {
            adjustmentNumber: saved.adjustmentNumber,
            reason: cleanReason,
            items: saved.items.map((i) => ({
              productId: i.productId,
              direction: i.direction,
              quantity: i.quantity.toString(),
              quantityBefore: i.quantityBefore?.toString() ?? null,
              quantityAfter: i.quantityAfter?.toString() ?? null,
            })),
          },
          reason: cleanReason,
          requestId,
        },
        tx,
      );

      return saved;
    });

    return this.mapAdjustment(posted);
  }

  async cancel(
    id: string,
    reason: string,
    actorUserId: string,
    requestId: string | null,
  ): Promise<StockAdjustmentView> {
    const cleanReason = validateCancellationReason(reason);

    const cancelled = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "stock_adjustments" WHERE "id" = ${id}::uuid FOR UPDATE
      `;

      const adj = await tx.stockAdjustment.findUnique({
        where: { id },
        include: ADJUSTMENT_INCLUDE,
      });
      if (!adj) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على تسوية المخزون المطلوبة',
          404,
        );
      }

      assertAdjustmentCancellable(adj.status);

      await this.inventoryLedger.lockBalances(
        tx,
        adj.items.map((i) => i.productId),
      );

      const now = new Date();
      for (const item of adj.items) {
        const originalMovement = item.inventoryMovementId
          ? await tx.inventoryMovement.findUnique({
              where: { id: item.inventoryMovementId },
            })
          : null;

        const wasIncrease = item.direction === 'INCREASE';
        await this.inventoryLedger.applyMovement(tx, {
          productId: item.productId,
          movementDate: now,
          movementType: 'REVERSAL',
          quantityIn: wasIncrease ? '0' : item.quantity.toString(),
          quantityOut: wasIncrease ? item.quantity.toString() : '0',
          unitCost: originalMovement?.unitCost?.toString() ?? null,
          sourceType: 'STOCK_ADJUSTMENT_REVERSAL',
          sourceId: adj.id,
          sourceItemId: item.id,
          reversalOfId: item.inventoryMovementId,
          description: `عكس تسوية مخزون ${adj.adjustmentNumber}: ${cleanReason}`,
          createdBy: actorUserId,
        });
      }

      const saved = await tx.stockAdjustment.update({
        where: { id: adj.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelledBy: actorUserId,
          cancellationReason: cleanReason,
        },
        include: ADJUSTMENT_INCLUDE,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'STOCK_ADJUSTMENT_CANCELLED',
          entityType: 'StockAdjustment',
          entityId: saved.id,
          beforeData: { status: 'POSTED' },
          afterData: { status: 'CANCELLED', cancellationReason: cleanReason },
          reason: cleanReason,
          requestId,
        },
        tx,
      );

      return saved;
    });

    return this.mapAdjustment(cancelled);
  }
}
