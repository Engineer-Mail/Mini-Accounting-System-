import { Inject, Injectable } from '@nestjs/common';
import type { CashboxSourceType, Prisma } from '@prisma/client';
import { buildPaginationMeta } from '../../../../shared/application/dto/pagination.dto.js';
import { Money } from '../../../../shared/domain/value-objects/money.vo.js';
import { Quantity } from '../../../../shared/domain/value-objects/quantity.vo.js';
import { PrismaService } from '../../../../shared/infrastructure/database/prisma.service.js';
import {
  computeShortfall,
  computeStockValue,
  isLowStock,
} from '../../../inventory/domain/rules/inventory.rules.js';
import {
  EXPENSES_INCOME_QUERY_PORT,
  type ExpensesIncomeQueryPort,
} from '../../application/ports/expenses-income-query.port.js';
import type {
  CashboxReportRow,
  CashboxReportSummary,
  DailySalesPurchasesPoint,
  ExpensesIncomeReportRow,
  ExpensesIncomeReportSummary,
  InventoryReportRow,
  InventoryReportSummary,
  LowStockReportRow,
  LowStockReportSummary,
  PartyBalanceReportRow,
  PartyBalancesSummary,
  PurchasesReportRow,
  PurchasesReportSummary,
  ReportHeader,
  ReportPayload,
  SalesReportRow,
  SalesReportSummary,
} from '../../domain/entities/report.entities.js';
import type {
  CashboxReportFilter,
  ExpensesIncomeReportFilter,
  InventoryReportFilter,
  LowStockReportFilter,
  PartyBalancesReportFilter,
  PurchasesReportFilter,
  ReportsRepository,
  SalesReportFilter,
} from '../../domain/repositories/reports.repository.js';
import {
  computeCashboxClosingBalance,
  deriveInvoicePaymentState,
  INVENTORY_VALUATION_DISCLAIMER,
} from '../../domain/rules/report.rules.js';

@Injectable()
export class PrismaReportsRepository implements ReportsRepository {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(EXPENSES_INCOME_QUERY_PORT)
    private readonly expensesIncomeQuery: ExpensesIncomeQueryPort,
  ) {}

  private async buildHeader(
    reportCode: string,
    reportTitle: string,
    from: Date | null,
    to: Date | null,
    appliedFilters: Record<string, string | boolean | null>,
  ): Promise<ReportHeader> {
    const store = await this.prisma.storeSettings.findFirst();
    return {
      reportCode,
      reportTitle,
      storeName: store?.storeName ?? 'متجر المحاسبة المصغر',
      storePhone: store?.storePhone ?? null,
      storeAddress: store?.storeAddress ?? null,
      currencyCode: store?.currencyCode ?? 'YER',
      currencyName: store?.currencyName ?? 'ريال يمني',
      from: from ? from.toISOString() : null,
      to: to ? to.toISOString() : null,
      appliedFilters,
      generatedAt: new Date().toISOString(),
    };
  }

  private sumActiveAllocations(
    allocations: Array<{
      allocatedAmount: Prisma.Decimal;
      paymentTransaction: { status: string };
    }>,
  ): Money {
    return allocations.reduce((acc, a) => {
      if (a.paymentTransaction.status !== 'POSTED') return acc;
      return acc.add(Money.of(a.allocatedAmount.toString()));
    }, Money.zero());
  }

  async getSalesReport(
    filter: SalesReportFilter,
  ): Promise<
    ReportPayload<
      SalesReportSummary,
      SalesReportRow,
      { cancelledRows: SalesReportRow[] }
    >
  > {
    const baseWhere: Prisma.SalesInvoiceWhereInput = {
      invoiceDate: { gte: filter.from, lte: filter.to },
      status: { in: ['POSTED', 'CANCELLED'] },
    };
    if (filter.customerId) baseWhere.customerId = filter.customerId;
    if (filter.productId) {
      baseWhere.items = { some: { productId: filter.productId } };
    }

    const [header, invoices] = await Promise.all([
      this.buildHeader('SALES', 'تقرير المبيعات', filter.from, filter.to, {
        customerId: filter.customerId ?? null,
        productId: filter.productId ?? null,
        includeCancelled: Boolean(filter.includeCancelled),
      }),
      this.prisma.salesInvoice.findMany({
        where: baseWhere,
        include: {
          customer: true,
          allocations: { include: { paymentTransaction: true } },
        },
        orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const mapRow = (inv: (typeof invoices)[number]): SalesReportRow => {
      const total = Money.of(inv.totalAmount.toString());
      const paid = this.sumActiveAllocations(inv.allocations);
      const remaining = total.subtract(paid);
      const safeRemaining = remaining.isNegative() ? Money.zero() : remaining;
      return {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        invoiceDate: inv.invoiceDate.toISOString(),
        customerId: inv.customerId,
        customerName: inv.customer?.name ?? 'عميل نقدي (بيع عام)',
        status: inv.status,
        paymentState: deriveInvoicePaymentState(total, paid),
        subtotal: inv.subtotal.toFixed(2),
        discountAmount: inv.discountAmount.toFixed(2),
        totalAmount: total.toString(),
        paidAmount: paid.toString(),
        remainingAmount: safeRemaining.toString(),
        cancellationReason: inv.cancellationReason,
      };
    };

    const postedRows: SalesReportRow[] = [];
    const cancelledRows: SalesReportRow[] = [];

    let grossSubtotal = Money.zero();
    let totalDiscount = Money.zero();
    let netSalesTotal = Money.zero();
    let totalCollected = Money.zero();
    let totalOutstanding = Money.zero();
    let cancelledTotal = Money.zero();

    for (const inv of invoices) {
      const row = mapRow(inv);
      if (inv.status === 'POSTED') {
        postedRows.push(row);
        grossSubtotal = grossSubtotal.add(Money.of(row.subtotal));
        totalDiscount = totalDiscount.add(Money.of(row.discountAmount));
        netSalesTotal = netSalesTotal.add(Money.of(row.totalAmount));
        totalCollected = totalCollected.add(Money.of(row.paidAmount));
        totalOutstanding = totalOutstanding.add(Money.of(row.remainingAmount));
      } else if (inv.status === 'CANCELLED') {
        cancelledRows.push(row);
        cancelledTotal = cancelledTotal.add(Money.of(row.totalAmount));
      }
    }

    const skip = (filter.page - 1) * filter.limit;
    const pagedRows = postedRows.slice(skip, skip + filter.limit);

    return {
      header,
      summary: {
        invoiceCount: postedRows.length,
        grossSubtotal: grossSubtotal.toString(),
        totalDiscount: totalDiscount.toString(),
        netSalesTotal: netSalesTotal.toString(),
        totalCollected: totalCollected.toString(),
        totalOutstanding: totalOutstanding.toString(),
        cancelledCount: cancelledRows.length,
        cancelledTotal: cancelledTotal.toString(),
      },
      rows: pagedRows,
      disclaimer: null,
      extra: {
        cancelledRows: filter.includeCancelled ? cancelledRows : [],
      },
      pagination: buildPaginationMeta(
        filter.page,
        filter.limit,
        postedRows.length,
      ),
    };
  }

  async getPurchasesReport(
    filter: PurchasesReportFilter,
  ): Promise<
    ReportPayload<
      PurchasesReportSummary,
      PurchasesReportRow,
      { cancelledRows: PurchasesReportRow[] }
    >
  > {
    const baseWhere: Prisma.PurchaseInvoiceWhereInput = {
      invoiceDate: { gte: filter.from, lte: filter.to },
      status: { in: ['POSTED', 'CANCELLED'] },
    };
    if (filter.supplierId) baseWhere.supplierId = filter.supplierId;
    if (filter.productId) {
      baseWhere.items = { some: { productId: filter.productId } };
    }

    const [header, invoices] = await Promise.all([
      this.buildHeader('PURCHASES', 'تقرير المشتريات', filter.from, filter.to, {
        supplierId: filter.supplierId ?? null,
        productId: filter.productId ?? null,
        includeCancelled: Boolean(filter.includeCancelled),
      }),
      this.prisma.purchaseInvoice.findMany({
        where: baseWhere,
        include: {
          supplier: true,
          allocations: { include: { paymentTransaction: true } },
        },
        orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const mapRow = (inv: (typeof invoices)[number]): PurchasesReportRow => {
      const total = Money.of(inv.totalAmount.toString());
      const paid = this.sumActiveAllocations(inv.allocations);
      const remaining = total.subtract(paid);
      const safeRemaining = remaining.isNegative() ? Money.zero() : remaining;
      return {
        invoiceId: inv.id,
        invoiceNumber: inv.invoiceNumber,
        supplierInvoiceNumber: inv.supplierInvoiceNumber,
        invoiceDate: inv.invoiceDate.toISOString(),
        supplierId: inv.supplierId,
        supplierName: inv.supplier.name,
        status: inv.status,
        paymentState: deriveInvoicePaymentState(total, paid),
        subtotal: inv.subtotal.toFixed(2),
        discountAmount: inv.discountAmount.toFixed(2),
        totalAmount: total.toString(),
        paidAmount: paid.toString(),
        remainingAmount: safeRemaining.toString(),
        cancellationReason: inv.cancellationReason,
      };
    };

    const postedRows: PurchasesReportRow[] = [];
    const cancelledRows: PurchasesReportRow[] = [];

    let grossSubtotal = Money.zero();
    let totalDiscount = Money.zero();
    let netPurchasesTotal = Money.zero();
    let totalPaid = Money.zero();
    let totalOutstanding = Money.zero();
    let cancelledTotal = Money.zero();

    for (const inv of invoices) {
      const row = mapRow(inv);
      if (inv.status === 'POSTED') {
        postedRows.push(row);
        grossSubtotal = grossSubtotal.add(Money.of(row.subtotal));
        totalDiscount = totalDiscount.add(Money.of(row.discountAmount));
        netPurchasesTotal = netPurchasesTotal.add(Money.of(row.totalAmount));
        totalPaid = totalPaid.add(Money.of(row.paidAmount));
        totalOutstanding = totalOutstanding.add(Money.of(row.remainingAmount));
      } else if (inv.status === 'CANCELLED') {
        cancelledRows.push(row);
        cancelledTotal = cancelledTotal.add(Money.of(row.totalAmount));
      }
    }

    const skip = (filter.page - 1) * filter.limit;
    return {
      header,
      summary: {
        invoiceCount: postedRows.length,
        grossSubtotal: grossSubtotal.toString(),
        totalDiscount: totalDiscount.toString(),
        netPurchasesTotal: netPurchasesTotal.toString(),
        totalPaid: totalPaid.toString(),
        totalOutstanding: totalOutstanding.toString(),
        cancelledCount: cancelledRows.length,
        cancelledTotal: cancelledTotal.toString(),
      },
      rows: postedRows.slice(skip, skip + filter.limit),
      disclaimer: null,
      extra: {
        cancelledRows: filter.includeCancelled ? cancelledRows : [],
      },
      pagination: buildPaginationMeta(
        filter.page,
        filter.limit,
        postedRows.length,
      ),
    };
  }

  async getExpensesIncomeReport(
    filter: ExpensesIncomeReportFilter,
  ): Promise<
    ReportPayload<ExpensesIncomeReportSummary, ExpensesIncomeReportRow>
  > {
    const [header, result] = await Promise.all([
      this.buildHeader(
        'EXPENSES_INCOMES',
        'تقرير المصروفات والإيرادات الأخرى',
        filter.from,
        filter.to,
        {
          type: filter.type ?? 'ALL',
          search: filter.search ?? null,
        },
      ),
      this.expensesIncomeQuery.query({
        from: filter.from,
        to: filter.to,
        type: filter.type ?? 'ALL',
        search: filter.search,
        page: filter.page,
        limit: filter.limit,
      }),
    ]);

    return {
      header,
      summary: result.summary,
      rows: result.rows,
      disclaimer: null,
      pagination: buildPaginationMeta(filter.page, filter.limit, result.total),
    };
  }

  private async getPartyBalancesReport(
    kind: 'CUSTOMER' | 'SUPPLIER',
    filter: PartyBalancesReportFilter,
  ): Promise<ReportPayload<PartyBalancesSummary, PartyBalanceReportRow>> {
    const isCustomer = kind === 'CUSTOMER';
    const partyWhere: Prisma.PartyWhereInput = {
      partyType: { in: isCustomer ? ['CUSTOMER', 'BOTH'] : ['SUPPLIER', 'BOTH'] },
    };
    if (filter.search) {
      partyWhere.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { phone: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    const [header, parties, grouped] = await Promise.all([
      this.buildHeader(
        isCustomer ? 'CUSTOMER_BALANCES' : 'SUPPLIER_BALANCES',
        isCustomer ? 'تقرير أرصدة العملاء' : 'تقرير أرصدة الموردين',
        null,
        filter.asOf,
        {
          search: filter.search ?? null,
          onlyWithBalance: filter.onlyWithBalance ?? true,
        },
      ),
      this.prisma.party.findMany({
        where: partyWhere,
        orderBy: { name: 'asc' },
      }),
      this.prisma.partyLedgerEntry.groupBy({
        by: ['partyId'],
        where: { entryDate: { lte: filter.asOf } },
        _sum: { receivableDelta: true, payableDelta: true },
      }),
    ]);

    const balanceMap = new Map<string, Money>();
    for (const g of grouped) {
      const val = isCustomer
        ? Money.of(g._sum.receivableDelta?.toString() ?? '0')
        : Money.of(g._sum.payableDelta?.toString() ?? '0');
      balanceMap.set(g.partyId, val);
    }

    const onlyWithBalance = filter.onlyWithBalance ?? true;
    const allRows: PartyBalanceReportRow[] = [];
    let totalBalance = Money.zero();

    for (const party of parties) {
      const bal = balanceMap.get(party.id) ?? Money.zero();
      if (onlyWithBalance && bal.isZero()) continue;
      totalBalance = totalBalance.add(bal);
      allRows.push({
        partyId: party.id,
        partyName: party.name,
        partyType: party.partyType,
        phone: party.phone,
        balance: bal.toString(),
        isActive: party.isActive,
      });
    }

    allRows.sort((a, b) => Number(b.balance) - Number(a.balance));
    const skip = (filter.page - 1) * filter.limit;

    return {
      header,
      summary: {
        partiesCount: allRows.length,
        totalBalance: totalBalance.toString(),
      },
      rows: allRows.slice(skip, skip + filter.limit),
      disclaimer: null,
      pagination: buildPaginationMeta(
        filter.page,
        filter.limit,
        allRows.length,
      ),
    };
  }

  getCustomerBalancesReport(filter: PartyBalancesReportFilter) {
    return this.getPartyBalancesReport('CUSTOMER', filter);
  }

  getSupplierBalancesReport(filter: PartyBalancesReportFilter) {
    return this.getPartyBalancesReport('SUPPLIER', filter);
  }

  async getCashboxReport(
    filter: CashboxReportFilter,
  ): Promise<ReportPayload<CashboxReportSummary, CashboxReportRow>> {
    const [header, cashbox] = await Promise.all([
      this.buildHeader('CASHBOX', 'تقرير حركة الصندوق', filter.from, filter.to, {
        direction: filter.direction ?? null,
        sourceType: filter.sourceType ?? null,
      }),
      this.prisma.cashbox.findFirst({
        where: { isActive: true },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    if (!cashbox) {
      return {
        header,
        summary: {
          cashboxName: 'الصندوق الرئيسي',
          openingBalance: '0.00',
          totalReceipts: '0.00',
          totalPayments: '0.00',
          closingBalance: '0.00',
          movementCount: 0,
        },
        rows: [],
        disclaimer: null,
        pagination: buildPaginationMeta(filter.page, filter.limit, 0),
      };
    }

    // Opening balance before period start: cashbox.openingBalance + IN(< from) - OUT(< from)
    const [beforeGrouped, periodAll] = await Promise.all([
      this.prisma.cashboxTransaction.groupBy({
        by: ['direction'],
        where: {
          cashboxId: cashbox.id,
          transactionDate: { lt: filter.from },
        },
        _sum: { amount: true },
      }),
      this.prisma.cashboxTransaction.findMany({
        where: {
          cashboxId: cashbox.id,
          transactionDate: { gte: filter.from, lte: filter.to },
        },
        orderBy: [{ transactionDate: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    const inBefore = Money.of(
      beforeGrouped
        .find((g) => g.direction === 'IN')
        ?._sum.amount?.toString() ?? '0',
    );
    const outBefore = Money.of(
      beforeGrouped
        .find((g) => g.direction === 'OUT')
        ?._sum.amount?.toString() ?? '0',
    );
    const openingBalance = computeCashboxClosingBalance(
      cashbox.openingBalance.toString(),
      inBefore,
      outBefore,
    );

    let totalReceipts = Money.zero();
    let totalPayments = Money.zero();
    for (const tx of periodAll) {
      const amt = Money.of(tx.amount.toString());
      if (tx.direction === 'IN') totalReceipts = totalReceipts.add(amt);
      else totalPayments = totalPayments.add(amt);
    }
    const closingBalance = computeCashboxClosingBalance(
      openingBalance,
      totalReceipts,
      totalPayments,
    );

    const filteredRows = periodAll.filter((tx) => {
      if (filter.direction && tx.direction !== filter.direction) return false;
      if (
        filter.sourceType &&
        tx.sourceType !== (filter.sourceType as CashboxSourceType)
      ) {
        return false;
      }
      return true;
    });

    const skip = (filter.page - 1) * filter.limit;
    const paged = filteredRows.slice(skip, skip + filter.limit);

    const actorIds = [...new Set(paged.map((p) => p.createdBy))];
    const actors =
      actorIds.length > 0
        ? await this.prisma.user.findMany({
            where: { id: { in: actorIds } },
            select: { id: true, displayName: true },
          })
        : [];
    const actorMap = new Map(actors.map((a) => [a.id, a.displayName]));

    const rows: CashboxReportRow[] = paged.map((tx) => ({
      id: tx.id,
      transactionDate: tx.transactionDate.toISOString(),
      direction: tx.direction,
      amount: Money.of(tx.amount.toString()).toString(),
      balanceAfter: Money.of(tx.balanceAfter.toString()).toString(),
      sourceType: tx.sourceType,
      sourceId: tx.sourceId,
      description: tx.description,
      reversalOfId: tx.reversalOfId,
      createdByName: actorMap.get(tx.createdBy) ?? null,
    }));

    return {
      header,
      summary: {
        cashboxName: cashbox.name,
        openingBalance: openingBalance.toString(),
        totalReceipts: totalReceipts.toString(),
        totalPayments: totalPayments.toString(),
        closingBalance: closingBalance.toString(),
        movementCount: periodAll.length,
      },
      rows,
      disclaimer: null,
      pagination: buildPaginationMeta(
        filter.page,
        filter.limit,
        filteredRows.length,
      ),
    };
  }

  async getInventoryReport(
    filter: InventoryReportFilter,
  ): Promise<ReportPayload<InventoryReportSummary, InventoryReportRow>> {
    const productWhere: Prisma.ProductWhereInput = {};
    if (filter.isActive !== undefined) productWhere.isActive = filter.isActive;
    if (filter.categoryId) productWhere.categoryId = filter.categoryId;
    if (filter.productId) productWhere.id = filter.productId;
    if (filter.search) {
      productWhere.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { code: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    const [header, products, beforeGrouped, periodGrouped] = await Promise.all([
      this.buildHeader('INVENTORY', 'تقرير المخزون والحركة', filter.from, filter.to, {
        categoryId: filter.categoryId ?? null,
        productId: filter.productId ?? null,
        search: filter.search ?? null,
      }),
      this.prisma.product.findMany({
        where: productWhere,
        include: { unit: true, category: true, inventoryBalance: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.inventoryMovement.groupBy({
        by: ['productId'],
        where: { movementDate: { lt: filter.from } },
        _sum: { quantityIn: true, quantityOut: true },
      }),
      this.prisma.inventoryMovement.groupBy({
        by: ['productId'],
        where: { movementDate: { gte: filter.from, lte: filter.to } },
        _sum: { quantityIn: true, quantityOut: true },
      }),
    ]);

    const beforeMap = new Map<string, Quantity>();
    for (const g of beforeGrouped) {
      beforeMap.set(
        g.productId,
        Quantity.of(g._sum.quantityIn?.toString() ?? '0').subtract(
          Quantity.of(g._sum.quantityOut?.toString() ?? '0'),
        ),
      );
    }

    const periodMap = new Map<string, { qIn: Quantity; qOut: Quantity }>();
    for (const g of periodGrouped) {
      periodMap.set(g.productId, {
        qIn: Quantity.of(g._sum.quantityIn?.toString() ?? '0'),
        qOut: Quantity.of(g._sum.quantityOut?.toString() ?? '0'),
      });
    }

    let totalQuantityIn = Quantity.zero();
    let totalQuantityOut = Quantity.zero();
    let totalStockValue = Money.zero();
    let lowStockCount = 0;
    let incompleteCostCount = 0;

    const allRows: InventoryReportRow[] = products.map((p) => {
      const opening = beforeMap.get(p.id) ?? Quantity.zero();
      const period = periodMap.get(p.id) ?? {
        qIn: Quantity.zero(),
        qOut: Quantity.zero(),
      };
      const closing = opening.add(period.qIn).subtract(period.qOut);
      const avgUnitCost = p.inventoryBalance
        ? p.inventoryBalance.avgUnitCost.toFixed(2)
        : p.avgCost.toFixed(2);
      const stockValue = computeStockValue(closing.toString(), avgUnitCost);
      const reorderLevel = p.reorderLevel.toFixed(3);
      const low = isLowStock(closing.toString(), reorderLevel);
      const incomplete = p.inventoryBalance?.hasIncompleteCost ?? false;

      totalQuantityIn = totalQuantityIn.add(period.qIn);
      totalQuantityOut = totalQuantityOut.add(period.qOut);
      totalStockValue = totalStockValue.add(Money.of(stockValue));
      if (low) lowStockCount += 1;
      if (incomplete) incompleteCostCount += 1;

      return {
        productId: p.id,
        productCode: p.code,
        productName: p.name,
        categoryName: p.category?.name ?? null,
        unitName: p.unit.name,
        openingQuantity: opening.toString(),
        quantityIn: period.qIn.toString(),
        quantityOut: period.qOut.toString(),
        closingQuantity: closing.toString(),
        avgUnitCost,
        stockValue,
        hasIncompleteCost: incomplete,
        reorderLevel,
        isLowStock: low,
      };
    });

    const skip = (filter.page - 1) * filter.limit;
    return {
      header,
      summary: {
        productCount: allRows.length,
        totalQuantityIn: totalQuantityIn.toString(),
        totalQuantityOut: totalQuantityOut.toString(),
        totalStockValue: totalStockValue.toString(),
        lowStockCount,
        incompleteCostCount,
      },
      rows: allRows.slice(skip, skip + filter.limit),
      disclaimer: INVENTORY_VALUATION_DISCLAIMER,
      pagination: buildPaginationMeta(
        filter.page,
        filter.limit,
        allRows.length,
      ),
    };
  }

  async getLowStockReport(
    filter: LowStockReportFilter,
  ): Promise<ReportPayload<LowStockReportSummary, LowStockReportRow>> {
    const productWhere: Prisma.ProductWhereInput = { isActive: true };
    if (filter.categoryId) productWhere.categoryId = filter.categoryId;
    if (filter.search) {
      productWhere.OR = [
        { name: { contains: filter.search, mode: 'insensitive' } },
        { code: { contains: filter.search, mode: 'insensitive' } },
      ];
    }

    const [header, products] = await Promise.all([
      this.buildHeader('LOW_STOCK', 'تقرير المنتجات منخفضة المخزون', null, null, {
        categoryId: filter.categoryId ?? null,
        search: filter.search ?? null,
      }),
      this.prisma.product.findMany({
        where: productWhere,
        include: { unit: true, category: true, inventoryBalance: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    const rows: LowStockReportRow[] = [];
    let outOfStockCount = 0;

    for (const p of products) {
      const currentQty = p.inventoryBalance
        ? p.inventoryBalance.quantityOnHand.toFixed(3)
        : '0.000';
      const reorderLevel = p.reorderLevel.toFixed(3);
      if (!isLowStock(currentQty, reorderLevel)) continue;
      const isOut = Quantity.of(currentQty).isZero();
      if (isOut) outOfStockCount += 1;
      rows.push({
        productId: p.id,
        productCode: p.code,
        productName: p.name,
        categoryName: p.category?.name ?? null,
        unitName: p.unit.name,
        currentQuantity: currentQty,
        reorderLevel,
        shortfall: computeShortfall(currentQty, reorderLevel),
        status: isOut ? 'OUT_OF_STOCK' : 'LOW_STOCK',
      });
    }

    rows.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'OUT_OF_STOCK' ? -1 : 1;
      return Number(b.shortfall) - Number(a.shortfall);
    });

    const skip = (filter.page - 1) * filter.limit;
    return {
      header,
      summary: {
        totalAlerts: rows.length,
        outOfStockCount,
        lowStockCount: rows.length - outOfStockCount,
      },
      rows: rows.slice(skip, skip + filter.limit),
      disclaimer: null,
      pagination: buildPaginationMeta(filter.page, filter.limit, rows.length),
    };
  }

  async getDailySalesPurchasesSeries(
    from: Date,
    to: Date,
  ): Promise<DailySalesPurchasesPoint[]> {
    const [sales, purchases] = await Promise.all([
      this.prisma.salesInvoice.findMany({
        where: { status: 'POSTED', invoiceDate: { gte: from, lte: to } },
        select: { invoiceDate: true, totalAmount: true },
      }),
      this.prisma.purchaseInvoice.findMany({
        where: { status: 'POSTED', invoiceDate: { gte: from, lte: to } },
        select: { invoiceDate: true, totalAmount: true },
      }),
    ]);

    const toKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    const map = new Map<string, { sales: Money; purchases: Money }>();
    for (const s of sales) {
      const key = toKey(s.invoiceDate);
      const entry = map.get(key) ?? { sales: Money.zero(), purchases: Money.zero() };
      entry.sales = entry.sales.add(Money.of(s.totalAmount.toString()));
      map.set(key, entry);
    }
    for (const p of purchases) {
      const key = toKey(p.invoiceDate);
      const entry = map.get(key) ?? { sales: Money.zero(), purchases: Money.zero() };
      entry.purchases = entry.purchases.add(Money.of(p.totalAmount.toString()));
      map.set(key, entry);
    }

    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, val]) => ({
        date,
        salesTotal: val.sales.toString(),
        purchasesTotal: val.purchases.toString(),
      }));
  }
}
