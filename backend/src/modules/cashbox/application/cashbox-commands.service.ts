import { Inject, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  DomainError,
  ErrorCode,
} from '../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../identity/application/ports/audit-writer.port.js';
import type {
  PostCashboxAdjustmentDto,
  PostCashboxOpeningBalanceDto,
} from '../presentation/dto/cashbox.dto.js';
import { CashboxLedgerService } from './cashbox-ledger.service.js';

@Injectable()
export class CashboxCommandsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cashboxLedger: CashboxLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  async postOpeningBalance(
    cashboxId: string,
    dto: PostCashboxOpeningBalanceDto,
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

    return this.prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<
        Array<{ id: string; opening_posted_at: Date | null }>
      >`
        SELECT "id", "opening_posted_at"
        FROM "cashboxes"
        WHERE "id" = ${cashboxId}::uuid AND "is_active" = true
        FOR UPDATE
      `;
      if (!rows[0]) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'لم يتم العثور على الصندوق المطلوب',
          404,
        );
      }
      if (rows[0].opening_posted_at) {
        throw new DomainError(
          ErrorCode.ALREADY_POSTED,
          'تم تسجيل الرصيد الافتتاحي للصندوق مسبقاً. استخدم تسوية الصندوق لتسجيل أي تعديل موثق.',
          409,
        );
      }

      const openingDate = dto.openingDate
        ? new Date(dto.openingDate)
        : new Date();
      const description =
        dto.description?.trim() || 'الرصيد النقدي الافتتاحي للصندوق';

      const movement = await this.cashboxLedger.postMovement(tx, {
        cashboxId,
        transactionDate: openingDate,
        direction: 'IN',
        amount,
        sourceType: 'OPENING_BALANCE',
        sourceId: cashboxId,
        description,
        createdBy: actorUserId,
      });

      await tx.cashbox.update({
        where: { id: cashboxId },
        data: {
          openingBalance: amount.toString(),
          openingDate,
          openingPostedAt: new Date(),
          openingPostedBy: actorUserId,
          updatedBy: actorUserId,
        },
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'CASHBOX_OPENING_BALANCE_POSTED',
          entityType: 'Cashbox',
          entityId: cashboxId,
          afterData: {
            amount: amount.toString(),
            balanceAfter: movement.balanceAfter,
          },
          reason: description,
          requestId,
        },
        tx,
      );

      return movement;
    });
  }

  async postAdjustment(
    cashboxId: string,
    dto: PostCashboxAdjustmentDto,
    actorUserId: string,
    requestId: string | null,
  ) {
    const amount = Money.of(dto.amount);
    if (!amount.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'مبلغ التسوية يجب أن يكون أكبر من صفر',
        422,
      );
    }
    const reason = dto.reason.trim();
    if (!reason) {
      throw new DomainError(
        ErrorCode.CANCELLATION_REASON_REQUIRED,
        'سبب التسوية إلزامي',
        422,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const txDate = dto.transactionDate
        ? new Date(dto.transactionDate)
        : new Date();
      const sourceId = randomUUID();

      const movement = await this.cashboxLedger.postMovement(tx, {
        cashboxId,
        transactionDate: txDate,
        direction: dto.direction,
        amount,
        sourceType: 'ADJUSTMENT',
        sourceId,
        description: `تسوية صندوق: ${reason}`,
        createdBy: actorUserId,
      });

      await this.auditWriter.write(
        {
          actorUserId,
          action: 'CASHBOX_ADJUSTED',
          entityType: 'Cashbox',
          entityId: cashboxId,
          afterData: {
            transactionId: movement.transactionId,
            direction: dto.direction,
            amount: amount.toString(),
            balanceAfter: movement.balanceAfter,
          },
          reason,
          requestId,
        },
        tx,
      );

      return movement;
    });
  }
}
