import { Injectable } from '@nestjs/common';
import { Prisma, type InventoryMovementType } from '@prisma/client';
import { Decimal } from 'decimal.js';
import {
  DomainError,
  ErrorCode,
} from '../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';
import { Quantity } from '../../../shared/domain/value-objects/quantity.vo.js';

export interface ApplyInventoryMovementInput {
  productId: string;
  movementDate: Date;
  movementType: InventoryMovementType;
  quantityIn?: string | number | Decimal;
  quantityOut?: string | number | Decimal;
  unitCost?: string | number | Decimal | null;
  sourceType: string;
  sourceId: string;
  sourceItemId?: string | null;
  reversalOfId?: string | null;
  description?: string | null;
  createdBy: string;
}

export interface InventoryMovementResult {
  movementId: string;
  productId: string;
  balanceAfter: string;
  avgUnitCost: string;
}

/**
 * Source-of-truth ledger service for product stock and moving weighted-average cost.
 * All callers MUST run inside a Prisma interactive transaction (`tx`) and lock
 * multiple products in ascending `productId` order to prevent deadlocks.
 */
@Injectable()
export class InventoryLedgerService {
  /**
   * Lock balance rows in deterministic order before applying movements.
   * Ensures a balance row exists for every product.
   */
  async lockBalances(
    tx: Prisma.TransactionClient,
    productIds: string[],
  ): Promise<void> {
    const uniqueSorted = [...new Set(productIds)].sort();
    for (const productId of uniqueSorted) {
      await tx.$executeRaw`
        INSERT INTO "inventory_balances" ("product_id", "quantity_on_hand", "avg_unit_cost", "has_incomplete_cost", "updated_at")
        VALUES (${productId}::uuid, 0.000, 0.00, false, NOW())
        ON CONFLICT ("product_id") DO NOTHING
      `;
    }
    if (uniqueSorted.length > 0) {
      await tx.$queryRaw`
        SELECT "product_id"
        FROM "inventory_balances"
        WHERE "product_id" = ANY(${uniqueSorted}::uuid[])
        ORDER BY "product_id" ASC
        FOR UPDATE
      `;
    }
  }

  async applyMovement(
    tx: Prisma.TransactionClient,
    input: ApplyInventoryMovementInput,
  ): Promise<InventoryMovementResult> {
    const qtyIn = Quantity.of(input.quantityIn ?? 0);
    const qtyOut = Quantity.of(input.quantityOut ?? 0);

    const hasIn = qtyIn.isPositive();
    const hasOut = qtyOut.isPositive();
    if (qtyIn.isNegative() || qtyOut.isNegative() || hasIn === hasOut) {
      throw new DomainError(
        ErrorCode.INVALID_QUANTITY,
        'يجب أن تكون إحدى الكميتين (الوارد أو الصادر) موجبة والأخرى صفراً',
        422,
      );
    }

    // Lock balance row (idempotent if already locked by caller)
    await this.lockBalances(tx, [input.productId]);

    const balance = await tx.inventoryBalance.findUniqueOrThrow({
      where: { productId: input.productId },
    });

    const currentQty = Quantity.of(balance.quantityOnHand.toString());
    const currentAvgCost = Money.of(balance.avgUnitCost.toString());

    const newQty = hasIn ? currentQty.add(qtyIn) : currentQty.subtract(qtyOut);
    if (newQty.isNegative()) {
      const code =
        input.movementType === 'REVERSAL'
          ? ErrorCode.REVERSAL_BLOCKED_INSUFFICIENT_STOCK
          : ErrorCode.INSUFFICIENT_STOCK;
      throw new DomainError(
        code,
        'المخزون غير كافٍ لإتمام هذه العملية',
        422,
        {
          productId: input.productId,
          available: currentQty.toString(),
          requested: qtyOut.toString(),
        },
      );
    }

    let nextAvgCost = currentAvgCost;
    let hasIncompleteCost = balance.hasIncompleteCost;
    let movementUnitCost: Decimal | null = null;

    if (hasIn) {
      if (input.unitCost !== null && input.unitCost !== undefined) {
        const incomingCost = Money.of(input.unitCost);
        if (incomingCost.isNegative()) {
          throw new DomainError(
            ErrorCode.INVALID_AMOUNT,
            'تكلفة الوحدة لا يمكن أن تكون سالبة',
            422,
          );
        }
        movementUnitCost = new Decimal(incomingCost.toString());

        if (
          input.movementType === 'PURCHASE' ||
          input.movementType === 'OPENING_STOCK' ||
          input.movementType === 'ADJUSTMENT_IN'
        ) {
          const prevValue = currentQty
            .toDecimal()
            .times(currentAvgCost.toDecimal());
          const addedValue = qtyIn.toDecimal().times(incomingCost.toDecimal());
          const totalQty = newQty.toDecimal();
          if (totalQty.gt(0)) {
            nextAvgCost = Money.of(prevValue.plus(addedValue).div(totalQty));
          }
        }
      } else if (input.movementType === 'OPENING_STOCK') {
        hasIncompleteCost = true;
      }
    } else {
      // Stock-out uses current moving weighted-average cost unless explicitly provided (e.g. reversal)
      movementUnitCost =
        input.unitCost !== null && input.unitCost !== undefined
          ? new Decimal(Money.of(input.unitCost).toString())
          : new Decimal(currentAvgCost.toString());

      // When reversing a purchase, recalculate remaining weighted-average cost if possible
      if (
        input.movementType === 'REVERSAL' &&
        input.unitCost !== null &&
        input.unitCost !== undefined &&
        newQty.isPositive()
      ) {
        const prevValue = currentQty
          .toDecimal()
          .times(currentAvgCost.toDecimal());
        const removedValue = qtyOut
          .toDecimal()
          .times(Money.of(input.unitCost).toDecimal());
        const remainingValue = prevValue.minus(removedValue);
        if (remainingValue.gte(0)) {
          nextAvgCost = Money.of(remainingValue.div(newQty.toDecimal()));
        }
      }
    }

    const movement = await tx.inventoryMovement.create({
      data: {
        productId: input.productId,
        movementDate: input.movementDate,
        movementType: input.movementType,
        quantityIn: qtyIn.toString(),
        quantityOut: qtyOut.toString(),
        unitCost: movementUnitCost ? movementUnitCost.toFixed(2) : null,
        balanceAfter: newQty.toString(),
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        sourceItemId: input.sourceItemId ?? null,
        reversalOfId: input.reversalOfId ?? null,
        description: input.description ?? null,
        createdBy: input.createdBy,
      },
    });

    await tx.inventoryBalance.update({
      where: { productId: input.productId },
      data: {
        quantityOnHand: newQty.toString(),
        avgUnitCost: nextAvgCost.toString(),
        hasIncompleteCost,
      },
    });

    // Keep product.avgCost synced for quick read displays
    await tx.product.update({
      where: { id: input.productId },
      data: { avgCost: nextAvgCost.toString() },
    });

    return {
      movementId: movement.id,
      productId: input.productId,
      balanceAfter: newQty.toString(),
      avgUnitCost: nextAvgCost.toString(),
    };
  }
}
