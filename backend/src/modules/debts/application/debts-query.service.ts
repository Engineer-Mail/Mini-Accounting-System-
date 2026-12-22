import { Injectable } from '@nestjs/common';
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
import type {
  ListDebtsQueryDto,
  ListPaymentTransactionsQueryDto,
  PartyStatementQueryDto,
} from '../presentation/dto/debts.dto.js';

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

@Injectable()
export class DebtsQueryService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary() {
    const [totals, settings, byParty] = await Promise.all([
      this.prisma.partyLedgerEntry.aggregate({
        _sum: { receivableDelta: true, payableDelta: true },
      }),
      this.prisma.storeSettings.findFirst(),
      this.prisma.partyLedgerEntry.groupBy({
        by: ['partyId'],
        _sum: { receivableDelta: true, payableDelta: true },
      }),
    ]);

    const totalReceivables = Money.of(
      totals._sum.receivableDelta?.toString() ?? '0',
    );
    const totalPayables = Money.of(
      totals._sum.payableDelta?.toString() ?? '0',
    );

    let customerDebtorsCount = 0;
    let supplierCreditorsCount = 0;
    for (const row of byParty) {
      const rec = Money.of(row._sum.receivableDelta?.toString() ?? '0');
      const pay = Money.of(row._sum.payableDelta?.toString() ?? '0');
      if (rec.isPositive()) customerDebtorsCount += 1;
      if (pay.isPositive()) supplierCreditorsCount += 1;
    }

    return {
      totalReceivables: totalReceivables.toString(),
      totalPayables: totalPayables.toString(),
      netPosition: totalReceivables.subtract(totalPayables).toString(),
      customerDebtorsCount,
      supplierCreditorsCount,
      currencyCode: settings?.currencyCode ?? 'YER',
    };
  }

  async listDebtsByKind(
    kind: 'CUSTOMER' | 'SUPPLIER',
    query: ListDebtsQueryDto,
  ) {
    const pag = normalizePagination(query);

    const partyWhere: Prisma.PartyWhereInput = {
      partyType: kind === 'CUSTOMER' ? { in: ['CUSTOMER', 'BOTH'] } : { in: ['SUPPLIER', 'BOTH'] },
    };
    if (query.search?.trim()) {
      const s = query.search.trim();
      partyWhere.OR = [
        { name: { contains: s, mode: 'insensitive' } },
        { phone: { contains: s, mode: 'insensitive' } },
      ];
    }

    const parties = await this.prisma.party.findMany({
      where: partyWhere,
      orderBy: { name: 'asc' },
    });

    if (parties.length === 0) {
      return { items: [], meta: buildPaginationMeta(pag.page, pag.limit, 0) };
    }

    const partyIds = parties.map((p) => p.id);
    const grouped = await this.prisma.partyLedgerEntry.groupBy({
      by: ['partyId'],
      where: { partyId: { in: partyIds } },
      _sum: { receivableDelta: true, payableDelta: true },
    });

    const balanceMap = new Map<string, { rec: Money; pay: Money }>();
    for (const g of grouped) {
      balanceMap.set(g.partyId, {
        rec: Money.of(g._sum.receivableDelta?.toString() ?? '0'),
        pay: Money.of(g._sum.payableDelta?.toString() ?? '0'),
      });
    }

    const rows = parties
      .map((p) => {
        const bal = balanceMap.get(p.id) ?? {
          rec: Money.zero(),
          pay: Money.zero(),
        };
        const balance = kind === 'CUSTOMER' ? bal.rec : bal.pay;
        return {
          partyId: p.id,
          name: p.name,
          phone: p.phone,
          partyType: p.partyType,
          isActive: p.isActive,
          receivableBalance: bal.rec.toString(),
          payableBalance: bal.pay.toString(),
          balance: balance.toString(),
        };
      })
      .filter((r) => Money.of(r.balance).isPositive() || !!query.search?.trim());

    const total = rows.length;
    const paged = rows.slice(pag.skip, pag.skip + pag.limit);

    return {
      items: paged,
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }

  async getPartyStatement(partyId: string, query: PartyStatementQueryDto) {
    const party = await this.prisma.party.findUnique({
      where: { id: partyId },
    });
    if (!party) {
      throw new DomainError(
        ErrorCode.RESOURCE_NOT_FOUND,
        'لم يتم العثور على الطرف المطلوب',
        404,
      );
    }

    const settings = await this.prisma.storeSettings.findFirst();
    const fromDate = query.from ? parseStartOfDay(query.from) : null;
    const toDate = query.to ? parseEndOfDay(query.to) : null;

    let openingReceivable = Money.zero();
    let openingPayable = Money.zero();

    if (fromDate) {
      const prior = await this.prisma.partyLedgerEntry.aggregate({
        where: { partyId, entryDate: { lt: fromDate } },
        _sum: { receivableDelta: true, payableDelta: true },
      });
      openingReceivable = Money.of(
        prior._sum.receivableDelta?.toString() ?? '0',
      );
      openingPayable = Money.of(prior._sum.payableDelta?.toString() ?? '0');
    }

    const where: Prisma.PartyLedgerEntryWhereInput = { partyId };
    if (fromDate || toDate) {
      where.entryDate = {};
      if (fromDate) where.entryDate.gte = fromDate;
      if (toDate) where.entryDate.lte = toDate;
    }

    const entries = await this.prisma.partyLedgerEntry.findMany({
      where,
      orderBy: [{ entryDate: 'asc' }, { createdAt: 'asc' }],
    });

    let runningRec = openingReceivable;
    let runningPay = openingPayable;
    let totalRecDelta = Money.zero();
    let totalPayDelta = Money.zero();

    const lines = entries.map((e) => {
      const recDelta = Money.of(e.receivableDelta.toString());
      const payDelta = Money.of(e.payableDelta.toString());
      totalRecDelta = totalRecDelta.add(recDelta);
      totalPayDelta = totalPayDelta.add(payDelta);
      runningRec = runningRec.add(recDelta);
      runningPay = runningPay.add(payDelta);

      return {
        id: e.id,
        entryDate: e.entryDate.toISOString(),
        entryType: e.entryType,
        description: e.description,
        receivableDelta: recDelta.toString(),
        payableDelta: payDelta.toString(),
        runningReceivable: runningRec.toString(),
        runningPayable: runningPay.toString(),
        sourceType: e.sourceType,
        sourceId: e.sourceId,
        reversalOfId: e.reversalOfId,
      };
    });

    return {
      partyId: party.id,
      partyName: party.name,
      partyType: party.partyType,
      phone: party.phone,
      currencyCode: settings?.currencyCode ?? 'YER',
      from: fromDate ? fromDate.toISOString() : null,
      to: toDate ? toDate.toISOString() : null,
      openingReceivable: openingReceivable.toString(),
      openingPayable: openingPayable.toString(),
      closingReceivable: runningRec.toString(),
      closingPayable: runningPay.toString(),
      totalReceivableDelta: totalRecDelta.toString(),
      totalPayableDelta: totalPayDelta.toString(),
      netBalance: runningRec.subtract(runningPay).toString(),
      lines,
    };
  }

  async listPaymentTransactions(query: ListPaymentTransactionsQueryDto) {
    const pag = normalizePagination(query);
    const where: Prisma.PaymentTransactionWhereInput = {};

    if (query.transactionType) where.transactionType = query.transactionType;
    if (query.status) where.status = query.status;
    if (query.partyId) where.partyId = query.partyId;
    if (query.from || query.to) {
      where.transactionDate = {};
      if (query.from) where.transactionDate.gte = parseStartOfDay(query.from);
      if (query.to) where.transactionDate.lte = parseEndOfDay(query.to);
    }
    if (query.search?.trim()) {
      const s = query.search.trim();
      where.OR = [
        { transactionNumber: { contains: s, mode: 'insensitive' } },
        { description: { contains: s, mode: 'insensitive' } },
      ];
    }

    const [total, rows] = await Promise.all([
      this.prisma.paymentTransaction.count({ where }),
      this.prisma.paymentTransaction.findMany({
        where,
        include: {
          party: true,
          cashbox: true,
          allocations: {
            include: {
              salesInvoice: { select: { id: true, invoiceNumber: true } },
              purchaseInvoice: { select: { id: true, invoiceNumber: true } },
            },
          },
        },
        orderBy: [{ transactionDate: 'desc' }, { createdAt: 'desc' }],
        skip: pag.skip,
        take: pag.limit,
      }),
    ]);

    return {
      items: rows.map((t) => ({
        id: t.id,
        transactionNumber: t.transactionNumber,
        transactionType: t.transactionType,
        partyId: t.partyId,
        partyName: t.party?.name ?? 'عميل نقدي',
        cashboxId: t.cashboxId,
        cashboxName: t.cashbox.name,
        transactionDate: t.transactionDate.toISOString(),
        amount: t.amount.toFixed(2),
        paymentMethod: t.paymentMethod,
        description: t.description,
        status: t.status,
        cancellationReason: t.cancellationReason,
        allocations: t.allocations.map((a) => ({
          id: a.id,
          invoiceType: a.invoiceType,
          invoiceId: a.salesInvoiceId ?? a.purchaseInvoiceId,
          invoiceNumber:
            a.salesInvoice?.invoiceNumber ??
            a.purchaseInvoice?.invoiceNumber ??
            null,
          allocatedAmount: a.allocatedAmount.toFixed(2),
        })),
        createdAt: t.createdAt.toISOString(),
      })),
      meta: buildPaginationMeta(pag.page, pag.limit, total),
    };
  }
}
