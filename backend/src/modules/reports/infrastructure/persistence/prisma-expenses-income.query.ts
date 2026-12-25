import { Injectable } from '@nestjs/common';
import type { CashboxSourceType, Prisma } from '@prisma/client';
import { Money } from '../../../../shared/domain/value-objects/money.vo.js';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import type {
  ExpensesIncomeQueryFilter,
  ExpensesIncomeQueryPort,
  ExpensesIncomeQueryResult,
} from '../../application/ports/expenses-income-query.port.js';
import type { ExpensesIncomeReportRow } from '../../domain/entities/report.entities.js';

@Injectable()
export class PrismaExpensesIncomeQuery implements ExpensesIncomeQueryPort {
  constructor(private readonly prisma: PrismaService) {}

  async query(
    filter: ExpensesIncomeQueryFilter,
  ): Promise<ExpensesIncomeQueryResult> {
    const targetSources: CashboxSourceType[] =
      filter.type === 'EXPENSE'
        ? ['EXPENSE']
        : filter.type === 'OTHER_INCOME'
          ? ['OTHER_INCOME']
          : ['EXPENSE', 'OTHER_INCOME'];

    const where: Prisma.CashboxTransactionWhereInput = {
      sourceType: { in: targetSources },
      transactionDate: { gte: filter.from, lte: filter.to },
      reversalOfId: null,
    };

    if (filter.search) {
      where.description = { contains: filter.search, mode: 'insensitive' };
    }

    const [txs, reversals] = await Promise.all([
      this.prisma.cashboxTransaction.findMany({
        where,
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.cashboxTransaction.findMany({
        where: { reversalOfId: { not: null } },
        select: { reversalOfId: true },
      }),
    ]);

    const reversedIds = new Set(
      reversals
        .map((r) => r.reversalOfId)
        .filter((id): id is string => Boolean(id)),
    );

    // Exclude reversed transactions so net expenses/incomes reconcile 1:1 with cashbox
    const active = txs.filter((tx) => !reversedIds.has(tx.id));

    let totalExpenses = Money.zero();
    let totalOtherIncome = Money.zero();
    let expenseCount = 0;
    let otherIncomeCount = 0;

    for (const tx of active) {
      const amt = Money.of(tx.amount.toString());
      if (tx.sourceType === 'EXPENSE') {
        totalExpenses = totalExpenses.add(amt);
        expenseCount += 1;
      } else {
        totalOtherIncome = totalOtherIncome.add(amt);
        otherIncomeCount += 1;
      }
    }

    const skip = (filter.page - 1) * filter.limit;
    const paged = active.slice(skip, skip + filter.limit);

    const actorIds = [...new Set(paged.map((p) => p.createdBy))];
    const actors =
      actorIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, displayName: true },
          })
        : [];
    const actorMap = new Map(actors.map((a) => [a.id, a.displayName]));

    const rows: ExpensesIncomeReportRow[] = paged.map((tx) => ({
      id: tx.id,
      date: tx.transactionDate.toISOString(),
      type: tx.sourceType === 'EXPENSE' ? 'EXPENSE' : 'OTHER_INCOME',
      categoryName: null,
      source: tx.sourceType === 'OTHER_INCOME' ? 'إيراد آخر نقدي' : null,
      description: tx.description,
      amount: Money.of(tx.amount.toString()).toString(),
      referenceId: tx.sourceId,
      createdByName: actorMap.get(tx.createdBy) ?? null,
    }));

    return {
      summary: {
        expenseCount,
        totalExpenses: totalExpenses.toString(),
        otherIncomeCount,
        totalOtherIncome: totalOtherIncome.toString(),
        netFlow: totalOtherIncome.subtract(totalExpenses).toString(),
      },
      rows,
      total: active.length,
    };
  }
}
