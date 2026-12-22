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
  CreateExpenseCategoryDto,
  CreateExpenseDto,
  ListExpensesQueryDto,
  UpdateExpenseCategoryDto,
} from '../presentation/dto/expenses.dto.js';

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

const EXPENSE_INCLUDE = {
  category: true,
  cashbox: true,
} satisfies Prisma.ExpenseInclude;

type ExpenseWithRelations = Prisma.ExpenseGetPayload<{
  include: typeof EXPENSE_INCLUDE;
}>;

@Injectable()
export class ExpensesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sequences: SequenceService,
    private readonly cashboxLedger: CashboxLedgerService,
    @Inject(AUDIT_WRITER) private readonly auditWriter: AuditWriter,
  ) {}

  private mapExpense(e: ExpenseWithRelations) {
    return {
      id: e.id,
      expenseNumber: e.expenseNumber,
      expenseCategoryId: e.expenseCategoryId,
      categoryName: e.category.name,
      cashboxId: e.cashboxId,
      cashboxName: e.cashbox.name,
      expenseDate: e.expenseDate.toISOString(),
      amount: e.amount.toFixed(2),
      paymentMethod: e.paymentMethod,
      description: e.description,
      status: e.status,
      cancelledAt: e.cancelledAt ? e.cancelledAt.toISOString() : null,
      cancelledBy: e.cancelledBy,
      cancellationReason: e.cancellationReason,
      createdAt: e.createdAt.toISOString(),
      createdBy: e.createdBy,
    };
  }

  // ---- Categories ----

  async listCategories(includeInactive = true) {
    const rows = await this.prisma.expenseCategory.findMany({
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

  async createCategory(dto: CreateExpenseCategoryDto, actorId: string) {
    const name = dto.name.trim();
    const existing = await this.prisma.expenseCategory.findUnique({
      where: { name },
    });
    if (existing) {
      throw new DomainError(
        ErrorCode.DUPLICATE_CATEGORY,
        'تصنيف المصروف موجود مسبقاً',
        409,
      );
    }
    const created = await this.prisma.expenseCategory.create({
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
    dto: UpdateExpenseCategoryDto,
    actorId: string,
  ) {
    const existing = await this.prisma.expenseCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'تصنيف المصروف غير موجود',
        404,
      );
    }
    if (dto.name && dto.name.trim() !== existing.name) {
      const dup = await this.prisma.expenseCategory.findUnique({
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
    const updated = await this.prisma.expenseCategory.update({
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
    const existing = await this.prisma.expenseCategory.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'تصنيف المصروف غير موجود',
        404,
      );
    }
    const updated = await this.prisma.expenseCategory.update({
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

  // ---- Expenses ----

  async list(query: ListExpensesQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.ExpenseWhereInput = {};

    if (query.status) where.status = query.status;
    if (query.expenseCategoryId) {
      where.expenseCategoryId = query.expenseCategoryId;
    }
    if (query.from || query.to) {
      where.expenseDate = {};
      if (query.from) where.expenseDate.gte = parseStartOfDay(query.from);
      if (query.to) where.expenseDate.lte = parseEndOfDay(query.to);
    }
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { expenseNumber: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.expense.count({ where }),
      this.prisma.expense.findMany({
        where,
        include: EXPENSE_INCLUDE,
        orderBy: [{ expenseDate: 'desc' }, { createdAt: 'desc' }],
        skip: pag.skip,
        take: pag.limit,
      }),
    ]);

    return {
      items: rows.map((e) => this.mapExpense(e)),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getById(id: string) {
    const expense = await this.prisma.expense.findUnique({
      where: { id },
      include: EXPENSE_INCLUDE,
    });
    if (!expense) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'المصروف غير موجود',
        404,
      );
    }
    return this.mapExpense(expense);
  }

  async create(
    dto: CreateExpenseDto,
    actorId: string,
    requestId: string | null,
    idempotencyKey?: string,
  ) {
    const amount = Money.of(dto.amount);
    if (!amount.isPositive()) {
      throw new DomainError(
        ErrorCode.INVALID_AMOUNT,
        'مبلغ المصروف يجب أن يكون أكبر من صفر',
        422,
      );
    }

    if (idempotencyKey) {
      const existing = await this.prisma.expense.findUnique({
        where: { idempotencyKey },
        include: EXPENSE_INCLUDE,
      });
      if (existing) return this.mapExpense(existing);
    }

    return this.prisma.$transaction(async (tx) => {
      const category = await tx.expenseCategory.findFirst({
        where: { id: dto.expenseCategoryId, isActive: true },
      });
      if (!category) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'تصنيف المصروف غير موجود أو غير فعال',
          404,
        );
      }

      const expenseDate = new Date(dto.expenseDate);
      const expenseNumber = await this.sequences.nextNumber(
        tx,
        'EXPENSE',
        expenseDate,
      );

      const cashbox = await this.cashboxLedger.getActiveCashbox(
        tx,
        dto.cashboxId,
      );

      const expense = await tx.expense.create({
        data: {
          expenseNumber,
          expenseCategoryId: category.id,
          cashboxId: cashbox.id,
          expenseDate,
          amount: amount.toString(),
          paymentMethod: dto.paymentMethod?.trim() || 'CASH',
          description: dto.description.trim(),
          status: 'POSTED',
          idempotencyKey: idempotencyKey ?? null,
          createdBy: actorId,
        },
        include: EXPENSE_INCLUDE,
      });

      const cashResult = await this.cashboxLedger.postMovement(tx, {
        cashboxId: cashbox.id,
        transactionDate: expenseDate,
        direction: 'OUT',
        amount,
        sourceType: 'EXPENSE',
        sourceId: expense.id,
        description: `مصروف ${expenseNumber}: ${expense.description}`,
        createdBy: actorId,
      });

      await this.auditWriter.write(
        {
          actorUserId: actorId,
          action: 'EXPENSE_CREATED',
          entityType: 'expense',
          entityId: expense.id,
          afterData: {
            expenseNumber,
            amount: amount.toString(),
            categoryName: category.name,
            cashboxBalanceAfter: cashResult.balanceAfter,
          },
          requestId,
        },
        tx,
      );

      return {
        ...this.mapExpense(expense),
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
      const expense = await tx.expense.findUnique({
        where: { id },
        include: EXPENSE_INCLUDE,
      });
      if (!expense) {
        throw new DomainError(
          ErrorCode.RESOURCE_NOT_FOUND,
          'المصروف غير موجود',
          404,
        );
      }
      if (expense.status === 'CANCELLED') {
        throw new DomainError(
          ErrorCode.ALREADY_CANCELLED,
          'هذا المصروف ملغى مسبقاً',
          409,
        );
      }

      const originalTx = await tx.cashboxTransaction.findUnique({
        where: {
          sourceType_sourceId: {
            sourceType: 'EXPENSE',
            sourceId: expense.id,
          },
        },
      });

      const updated = await tx.expense.update({
        where: { id: expense.id },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelledBy: actorId,
          cancellationReason: cleanReason,
        },
        include: EXPENSE_INCLUDE,
      });

      const cashResult = await this.cashboxLedger.postMovement(tx, {
        cashboxId: expense.cashboxId,
        transactionDate: new Date(),
        direction: 'IN',
        amount: expense.amount.toString(),
        sourceType: 'REVERSAL',
        sourceId: expense.id,
        description: `عكس مصروف ${expense.expenseNumber}: ${cleanReason}`,
        reversalOfId: originalTx?.id ?? null,
        createdBy: actorId,
      });

      await this.auditWriter.write(
        {
          actorUserId: actorId,
          action: 'EXPENSE_CANCELLED',
          entityType: 'expense',
          entityId: expense.id,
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
        ...this.mapExpense(updated),
        cashboxBalanceAfter: cashResult.balanceAfter,
      };
    });
  }
}
