import { Injectable } from '@nestjs/common';
import {
  Prisma,
  type CashboxDirection,
  type CashboxSourceType,
} from '@prisma/client';
import {
  DomainError,
  ErrorCode,
} from '../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';

export interface PostCashboxMovementInput {
  cashboxId?: string;
  transactionDate: Date;
  direction: CashboxDirection;
  amount: string | number | Money;
  sourceType: CashboxSourceType;
  sourceId: string;
  description: string;
  reversalOfId?: string | null;
  createdBy: string;
}

export interface CashboxMovementResult {
  transactionId: string;
  cashboxId: string;
  balanceAfter: string;
}

/**
 * Source-of-truth ledger service for the single store cashbox (cash-only).
 * Locks the cashbox row `FOR UPDATE` inside caller transaction to prevent
 * concurrent outflows from driving the balance negative.
 */
@Injectable()
export class CashboxLedgerService {
  async getActiveCashbox(
    tx: Prisma.TransactionClient,
    cashboxId?: string,
  ): Promise<{ id: string; name: string; currentBalance: string }> {
    const cashbox = cashboxId
      ? await tx.cashbox.findFirst({ where: { id: cashboxId, isActive: true } })
      : await tx.cashbox.findFirst({
          where: { isActive: true },
          orderBy: { createdAt: 'asc' },
        });

    if (!cashbox) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على صندوق نقدي نشط',
        404,
      );
    }

    return {
      id: cashbox.id,
      name: cashbox.name,
      currentBalance: cashbox.currentBalance.toString(),
    };
  }

  async lockCashbox(
    tx: Prisma.TransactionClient,
    cashboxId: string,
  ): Promise<{ id: string; currentBalance: Money }> {
    const rows = await tx.$queryRaw<
      Array<{ id: string; current_balance: string }>
    >`
      SELECT "id", "current_balance"::text
      FROM "cashboxes"
      WHERE "id" = ${cashboxId}::uuid AND "is_active" = true
      FOR UPDATE
    `;
    const row = rows[0];
    if (!row) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الصندوق المطلوب',
        404,
      );
    }
    return {
      id: row.id,
      currentBalance: Money.of(row.current_balance),
    };
  }

  async postMovement(
    tx: Prisma.TransactionClient,
    input: PostCashboxMovementInput,
  ): Promise<CashboxMovementResult> {
    const amount =
      input.amount instanceof Money ? input.amount : Money.of(input.amount);
    if (!amount.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'مبلغ الحركة النقدية يجب أن يكون أكبر من صفر',
        422,
      );
    }

    const active = await this.getActiveCashbox(tx, input.cashboxId);
    const locked = await this.lockCashbox(tx, active.id);

    const nextBalance =
      input.direction === 'IN'
        ? locked.currentBalance.add(amount)
        : locked.currentBalance.subtract(amount);

    if (nextBalance.isNegative()) {
      const code =
        input.sourceType === 'REVERSAL'
          ? ErrorCode.REVERSAL_BLOCKED_INSUFFICIENT_CASH
          : ErrorCode.INSUFFICIENT_CASHBOX_BALANCE;
      throw new DomainError(
        code,
        'رصيد الصندوق غير كافٍ لإتمام هذه العملية النقدية',
        422,
        {
          available: locked.currentBalance.toString(),
          requested: amount.toString(),
        },
      );
    }

    const created = await tx.cashboxTransaction.create({
      data: {
        cashboxId: locked.id,
        transactionDate: input.transactionDate,
        direction: input.direction,
        amount: amount.toString(),
        balanceAfter: nextBalance.toString(),
        sourceType: input.sourceType,
        sourceId: input.sourceId,
        description: input.description,
        reversalOfId: input.reversalOfId ?? null,
        createdBy: input.createdBy,
      },
    });

    await tx.cashbox.update({
      where: { id: locked.id },
      data: { currentBalance: nextBalance.toString() },
    });

    return {
      transactionId: created.id,
      cashboxId: locked.id,
      balanceAfter: nextBalance.toString(),
    };
  }
}
