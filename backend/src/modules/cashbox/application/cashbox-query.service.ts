import { Injectable } from '@nestjs/common';
import type { CashboxDirection, CashboxSourceType, Prisma } from '@prisma/client';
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
import type {
  CashboxStatementQueryDto,
  ListCashboxTransactionsQueryDto,
} from '../presentation/dto/cashbox.dto.js';

function parseEndOfDay(dateStr: string): Date {
  const d = new Date(dateStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    d.setUTCHours(23, 59, 59, 999);
  }
  return d;
}

function parseStartOfDay(dateStr: string): Date {
  const d = new Date(dateStr);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    d.setUTCHours(0, 0, 0, 0);
  }
  return d;
}

@Injectable()
export class CashboxQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async listCashboxes() {
    const cashboxes = await this.prisma.cashbox.findMany({
      orderBy: { createdAt: 'asc' },
    });
    const settings = await this.prisma.storeSettings.findFirst();
    const currencyCode = settings?.currencyCode ?? 'YER';

    return cashboxes.map((c) => ({
      id: c.id,
      name: c.name,
      openingBalance: c.openingBalance.toFixed(2),
      openingDate: c.openingDate.toISOString(),
      currentBalance: c.currentBalance.toFixed(2),
      isActive: c.isActive,
      currencyCode,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  }

  async getById(id: string) {
    const cashbox = await this.prisma.cashbox.findUnique({ where: { id } });
    if (!cashbox) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الصندوق المطلوب',
        404,
      );
    }
    const settings = await this.prisma.storeSettings.findFirst();
    return {
      id: cashbox.id,
      name: cashbox.name,
      openingBalance: cashbox.openingBalance.toFixed(2),
      openingDate: cashbox.openingDate.toISOString(),
      currentBalance: cashbox.currentBalance.toFixed(2),
      isActive: cashbox.isActive,
      currencyCode: settings?.currencyCode ?? 'YER',
      createdAt: cashbox.createdAt.toISOString(),
      updatedAt: cashbox.updatedAt.toISOString(),
    };
  }

  async getBalance(id: string) {
    const cashbox = await this.prisma.cashbox.findUnique({ where: { id } });
    if (!cashbox) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الصندوق المطلوب',
        404,
      );
    }
    const [inAgg, outAgg, settings] = await Promise.all([
      this.prisma.cashboxTransaction.aggregate({
        where: { cashboxId: id, direction: 'IN' },
        _sum: { amount: true },
      }),
      this.prisma.cashboxTransaction.aggregate({
        where: { cashboxId: id, direction: 'OUT' },
        _sum: { amount: true },
      }),
      this.prisma.storeSettings.findFirst(),
    ]);

    const totalIn = Money.of(inAgg._sum.amount?.toString() ?? '0');
    const totalOut = Money.of(outAgg._sum.amount?.toString() ?? '0');

    return {
      cashboxId: cashbox.id,
      name: cashbox.name,
      openingBalance: cashbox.openingBalance.toFixed(2),
      totalIn: totalIn.toString(),
      totalOut: totalOut.toString(),
      currentBalance: cashbox.currentBalance.toFixed(2),
      currencyCode: settings?.currencyCode ?? 'YER',
    };
  }

  async listTransactions(id: string, query: ListCashboxTransactionsQueryDto) {
    await this.getById(id);
    const pag = normalizePagination(query);

    const where: Prisma.CashboxTransactionWhereInput = { cashboxId: id };

    if (query.direction) {
      where.direction = query.direction as CashboxDirection;
    }
    if (query.sourceType) {
      where.sourceType = query.sourceType as CashboxSourceType;
    }
    if (query.from || query.to) {
      where.transactionDate = {};
      if (query.from) {
        where.transactionDate.gte = parseStartOfDay(query.from);
      }
      if (query.to) {
        where.transactionDate.lte = parseEndOfDay(query.to);
      }
    }
    if (query.search?.trim()) {
      where.description = {
        contains: query.search.trim(),
        mode: 'insensitive',
      };
    }

    const [total, rows] = await Promise.all([
      this.prisma.cashboxTransaction.count({ where }),
      this.prisma.cashboxTransaction.findMany({
        where,
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: pag.skip,
        take: pag.limit,
      }),
    ]);

    return {
      items: rows.map((t) => ({
        id: t.id,
        cashboxId: t.cashboxId,
        transactionDate: t.transactionDate.toISOString(),
        direction: t.direction,
        amount: t.amount.toFixed(2),
        balanceAfter: t.balanceAfter.toFixed(2),
        sourceType: t.sourceType,
        sourceId: t.sourceId,
        description: t.description,
        reversalOfId: t.reversalOfId,
        createdAt: t.createdAt.toISOString(),
        createdBy: t.createdBy,
      })),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getStatement(id: string, query: CashboxStatementQueryDto) {
    const cashbox = await this.getById(id);

    const fromDate = query.from ? parseStartOfDay(query.from) : null;
    const toDate = query.to ? parseEndOfDay(query.to) : null;

    let openingBalance = Money.of(cashbox.openingBalance);

    if (fromDate) {
      const [priorIn, priorOut] = await Promise.all([
        this.prisma.cashboxTransaction.aggregate({
          where: {
            cashboxId: id,
            direction: 'IN',
            transactionDate: { lt: fromDate },
          },
          _sum: { amount: true },
        }),
        this.prisma.cashboxTransaction.aggregate({
          where: {
            cashboxId: id,
            direction: 'OUT',
            transactionDate: { lt: fromDate },
          },
          _sum: { amount: true },
        }),
      ]);
      openingBalance = openingBalance
        .add(Money.of(priorIn._sum.amount?.toString() ?? '0'))
        .subtract(Money.of(priorOut._sum.amount?.toString() ?? '0'));
    }

    const where: Prisma.CashboxTransactionWhereInput = { cashboxId: id };
    if (fromDate || toDate) {
      where.transactionDate = {};
      if (fromDate) where.transactionDate.gte = fromDate;
      if (toDate) where.transactionDate.lte = toDate;
    }

    const txs = await this.prisma.cashboxTransaction.findMany({
      where,
      orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }],
    });

    let totalIn = Money.zero();
    let totalOut = Money.zero();
    let running = openingBalance;

    const bySource: Record<string, { in: Money; out: Money; count: number }> =
      {};

    const lines = txs.map((t) => {
      const amount = Money.of(t.amount.toString());
      if (t.direction === 'IN') {
        totalIn = totalIn.add(amount);
        running = running.add(amount);
      } else {
        totalOut = totalOut.add(amount);
        running = running.subtract(amount);
      }

      const bucket = bySource[t.sourceType] ?? {
        in: Money.zero(),
        out: Money.zero(),
        count: 0,
      };
      if (t.direction === 'IN') {
        bucket.in = bucket.in.add(amount);
      } else {
        bucket.out = bucket.out.add(amount);
      }
      bucket.count += 1;
      bySource[t.sourceType] = bucket;

      return {
        id: t.id,
        transactionDate: t.transactionDate.toISOString(),
        direction: t.direction,
        amount: amount.toString(),
        runningBalance: running.toString(),
        sourceType: t.sourceType,
        sourceId: t.sourceId,
        description: t.description,
        reversalOfId: t.reversalOfId,
      };
    });

    const closingBalance = openingBalance.add(totalIn).subtract(totalOut);

    const summaryBySource = Object.entries(bySource).map(([sourceType, v]) => ({
      sourceType,
      totalIn: v.in.toString(),
      totalOut: v.out.toString(),
      count: v.count,
    }));

    return {
      cashboxId: cashbox.id,
      cashboxName: cashbox.name,
      currencyCode: cashbox.currencyCode,
      from: fromDate ? fromDate.toISOString() : null,
      to: toDate ? toDate.toISOString() : null,
      openingBalance: openingBalance.toString(),
      totalIn: totalIn.toString(),
      totalOut: totalOut.toString(),
      closingBalance: closingBalance.toString(),
      summaryBySource,
      lines,
    };
  }
}
