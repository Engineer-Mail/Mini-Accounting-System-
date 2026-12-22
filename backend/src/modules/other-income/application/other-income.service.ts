import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  buildPaginationMeta,
  normalizePagination,
} from '../../../shared/application/dto/pagination.dto.js';
import {
  DomainError,
  ErrorCode,
} from '../../../shared/domain/errors/domain.error.js';
import { Money } from '../../../shared/domain/value-objects/money.vo.js';
import { PrismaService } from '../../../shared/infrastructure/database/prisma.service.js';
import { SequenceService } from '../../../shared/infrastructure/database/sequence.service.js';
import { CashboxLedgerService } from '../../cashbox/application/cashbox-ledger.service.js';
import {
  AUDIT_WRITER,
  type AuditWriter,
} from '../../identity/application/ports/audit-writer.port.js';
import type {
  CreateIncomeCategoryDto,
  CreateOtherIncomeDto,
  ListOtherIncomesQueryDto,
  UpdateIncomeCategoryDto,
} from '../presentation/dto/other-income.dto.js';

function parseStartOfDay(dateStr: string): Date {
  const d = new Date(dateStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) d.setUTCHours(0, 0, 0, 0);
  return d;
}

function parseEndOfDay(dateStr: string): Date {
  const d = new Date(dateStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) d.setUTCHours(23, 59, 59, 999);
  return d;
}

const INCOME_INCLUDE = {
  category: true,
  cashbox: true,
} satisfies Prisma.OtherIncomeInclude;

type IncomeWithRelations = Prisma.OtherIncomeGetPayload<{
  include: typeof INCOME_INCLUDE;
}>;

@Injectable()
export class OtherIncomeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequences: SequenceService,
    private readonly cashboxLedger: CashboxLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  private mapIncome(i: IncomeWithRelations) {
    return {
      id: i.id,
      incomeNumber: i.incomeNumber,
      incomeCategoryId: i.incomeCategoryId,
      categoryName: i.category.name,
      cashboxId: i.cashboxId,
      cashboxName: i.cashbox.name,
      incomeDate: i.incomeDate.toISOString(),
      amount: i.amount.toFixed(2),
      source: i.source,
      paymentMethod: i.paymentMethod,
      description: i.description,
      status: i.status,
      cancelledAt: i.cancelledAt ? i.cancelledAt.toISOString() : null,
      cancelledBy: i.cancelledBy,
      cancellationReason: i.cancellationReason,
      createdAt: i.createdAt.toISOString(),
      createdBy: i.createdBy,
    };
  }

  // ---- Categories ----

  async listCategories(includeInactive = true) {
    const rows = await this.prisma.incomeCategory.findMany({
      where: includeInactive ? undefined : { isActive: true },
      orderBy: { name: 'asc' },
    });
    return rows.map((c) => ({
      id: c.id,
      name: c.name,
      description: c.description,
      isActive: c.isActive,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async createCategory(dto: CreateIncomeCategoryDto, actorId: string) {
    const name = dto.name.trim();
    const existing = await this.prisma.incomeCategory.findUnique({
      where: { name },
    });
    if (existing) {
      throw new DomainError(
        ErrorCode.DUPLICATE_CATEGORY,
        'تصنيف الإيراد موجود مسبقاً',
        409,
      );
    }
    const created = await this.prisma.incomeCategory.create({
      data: {
        name,
        description: dto.description?.trim() || null,
        createdBy: actorId,
        updatedBy: actorId,
      },
    });
    return {
      id: created.id,
      name: created.name,
      description: created.description,
      isActive: created.isActive,
      createdAt: created.createdAt.toISOString(),
      updatedAt: created.updatedAt.toISOString(),
    };
  }

  async updateCategory(
    id: string,
    dto: UpdateIncomeCategoryDto,
    actorId: string,
  ) {
    const existing = await this.prisma.incomeCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'تصنيف الإيراد غير موجود',
        404,
      );
    }
    if (dto.name && dto.name.trim() !== existing.name) {
      const dup = await this.prisma.incomeCategory.findUnique({
        where: { name: dto.name.trim() },
      });
      if (dup) {
        throw new DomainError(
          ErrorCode.DUPLICATE_CATEGORY,
          'اسم التصنيف مستخدم مسبقاً',
          409,
        );
      }
    }
    const updated = await this.prisma.incomeCategory.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        description:
          dto.description !== undefined
            ? dto.description.trim() || null
            : undefined,
        updatedBy: actorId,
      },
    });
    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      isActive: updated.isActive,
      createdAt: updated.createdAt.toISOString(),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async setCategoryStatus(id: string, isActive: boolean, actorId: string) {
    const existing = await this.prisma.incomeCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'تصنيف الإيراد غير موجود',
        404,
      );
    }
    const updated = await this.prisma.incomeCategory.update({
      where: { id },
      data: { isActive, updatedBy: actorId },
    });
    return {
      id: updated.id,
      name: updated.name,
      description: updated.description,
      isActive: updated.isActive,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  // ---- Other Incomes ----

  async list(query: ListOtherIncomesQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.OtherIncomeWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.incomeCategoryId) {
      where.incomeCategoryId = query.incomeCategoryId;
    }
    if (query.from || query.to) {
      where.incomeDate = {};
      if (query.from) where.incomeDate.gte = parseStartOfDay(query.from);
      if (query.to) where.incomeDate.lte = parseEndOfDay(query.to);
    }
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { incomeNumber: { contains: s, mode: 'insensitive' } },
        { source: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.otherIncome.count({ where }),
      this.prisma.otherIncome.findMany({
        where,
        include: INCOME_INCLUDE,
        orderBy: [{ incomeDate: 'desc' }, { createdAt: 'desc' }],
        skip: pag.skip,
        take: pag.limit,
      }),
    ]);

    return {
      items: rows.map((i) => this.mapIncome(i)),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getById(id: string) {
    const income = await this.prisma.otherIncome.findUnique({
      where: { id },
      include: INCOME_INCLUDE,
    });
    if (!income) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'الإيراد غير موجود',
        404,
      );
    }
    return this.mapIncome(income);
  }

  async create(
    dto: CreateOtherIncomeDto,
    actorId: string,
    requestId: string | null,
    idempotencyKey?: string,
  ) {
    const amount = Money.of(dto.amount);
    if (!amount.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'مبلغ الإيراد يجب أن يكون أكبر من صفر',
        422,
      );
    }

    if (idempotencyKey) {
      const existing = await this.prisma.otherIncome.findUnique({
        where: { idempotencyKey },
        include: INCOME_INCLUDE,
      });
      if (existing) return this.mapIncome(existing);
    }

    return this.prisma.$transaction(async (tx) => {
      const category = await tx.incomeCategory.findFirst({
        where: { id: dto.incomeCategoryId, isActive: true },
      });
      if (!category) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'تصنيف الإيراد غير موجود أو غير فعال',
          404,
        );
      }

      const incomeDate = new Date(dto.incomeDate);
      const incomeNumber = await this.sequences.nextNumber(
        tx,
        'OTHER_INCOME',
        incomeDate,
      );

      const cashbox = await this.cashboxLedger.getActiveCashbox(
        tx,
        dto.cashboxId,
      );

      const income = await tx.otherIncome.create({
        data: {
          incomeNumber,
          incomeCategoryId: category.id,
          cashboxId: cashbox.id,
          incomeDate,
          amount: amount.toString(),
          source: dto.source.trim(),
          paymentMethod: dto.paymentMethod?.trim() || 'CASH',
          description: dto.description.trim(),
          status: 'POSTED',
          idempotencyKey: idempotencyKey ?? null,
          createdBy: actorId,
        },
        include: INCOME_INCLUDE,
      });

      const cashResult = await this.cashboxLedger.postMovement(tx, {
        cashboxId: cashbox.id,
        transactionDate: incomeDate,
        direction: 'IN',
        amount,
        sourceType: 'OTHER_INCOME',
        sourceId: income.id,
        description: `إيراد آخر ${incomeNumber}: ${income.source}`,
        createdBy: actorId,
      });

      await this.auditWriter.write(
        {
          actorUserId: actorId,
          action: 'OTHER_INCOME_CREATED',
          entityType: 'other_income',
          entityId: income.id,
          afterData: {
            incomeNumber,
            amount: amount.toString(),
            categoryName: category.name,
            source: income.source,
            cashboxBalanceAfter: cashResult.balanceAfter,
          },
          requestId,
        },
        tx,
      );

      return {
        ...this.mapIncome(income),
        cashboxBalanceAfter: cashResult.balanceAfter,
      };
    });
  }

  async cancel(
    id: string,
    reason: string,
    actorId: string,
    requestId: string | null,
  ) {
    const cleanReason = reason.trim();
    if (!cleanReason) {
      throw new DomainError(
        ErrorCode.CANCELLATION_REASON_REQUIRED,
        'سبب الإلغاء مطلوب',
        422,
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const income = await tx.otherIncome.findUnique({
        where: { id },
        include: INCOME_INCLUDE,
      });
      if (!income) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'الإيراد غير موجود',
          404,
        );
      }
      if (income.status === 'CANCELLED') {
        throw new DomainError(
          ErrorCode.ALREADY_CANCELLED,
          'هذا الإيراد ملغى مسبقاً',
          409,
        );
      }

      const originalTx = await tx.cashboxTransaction.findUnique({
        where: {
          sourceType_sourceId: {
            sourceType: 'OTHER_INCOME',
            sourceId: income.id,
          },
        },
      });

      const updated = await tx.otherIncome.update({
        where: { id: income.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelledBy: actorId,
          cancellationReason: cleanReason,
        },
        include: INCOME_INCLUDE,
      });

      const cashResult = await this.cashboxLedger.postMovement(tx, {
        cashboxId: income.cashboxId,
        transactionDate: new Date(),
        direction: 'OUT',
        amount: income.amount.toString(),
        sourceType: 'REVERSAL',
        sourceId: income.id,
        description: `عكس إيراد آخر ${income.incomeNumber}: ${cleanReason}`,
        reversalOfId: originalTx?.id ?? null,
        createdBy: actorId,
      });

      await this.auditWriter.write(
        {
          actorUserId: actorId,
          action: 'OTHER_INCOME_CANCELLED',
          entityType: 'other_income',
          entityId: income.id,
          beforeData: { status: 'POSTED' },
          afterData: {
            status: 'CANCELLED',
            cashboxBalanceAfter: cashResult.balanceAfter,
          },
          reason: cleanReason,
          requestId,
        },
        tx,
      );

      return {
        ...this.mapIncome(updated),
        cashboxBalanceAfter: cashResult.balanceAfter,
      };
    });
  }
}
