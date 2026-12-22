import { Injectable } from '@nestjs/common';
import { ReportsUseCases } from '../../../reports/application/use-cases/reports.use-cases.js';
import { resolveReportDateRange } from '../../../reports/domain/rules/report.rules.js';
import type {
  DashboardRecentInvoiceItem,
  DashboardSummaryView,
} from '../../domain/entities/dashboard.entities.js';
import { mergeAndSortRecentInvoices } from '../../domain/rules/dashboard.rules.js';

/**
 * Composes ReportsUseCases directly so every Dashboard KPI is guaranteed
 * to reconcile 1:1 with the corresponding detailed report (ACCOUNTING_LOGIC.md §11.9).
 */
@Injectable()
export class GetDashboardSummaryUseCase {
  constructor(private readonly reports: ReportsUseCases) {}

  async execute(fromInput?: string, toInput?: string): Promise<DashboardSummaryView> {
    const { from, to } = resolveReportDateRange(fromInput, toInput);

    const [
      salesReport,
      purchasesReport,
      expensesIncomeReport,
      cashboxReport,
      customerBalancesReport,
      supplierBalancesReport,
      inventoryReport,
      lowStockReport,
      dailySeries,
    ] = await Promise.all([
      this.reports.getSalesReport({ from, to, page: 1, limit: 5 }),
      this.reports.getPurchasesReport({ from, to, page: 1, limit: 5 }),
      this.reports.getExpensesIncomeReport({ from, to, type: 'ALL', page: 1, limit: 1 }),
      this.reports.getCashboxReport({ from, to, page: 1, limit: 1 }),
      this.reports.getCustomerBalancesReport({ asOf: to, onlyWithBalance: true, page: 1, limit: 1 }),
      this.reports.getSupplierBalancesReport({ asOf: to, onlyWithBalance: true, page: 1, limit: 1 }),
      this.reports.getInventoryReport({ from, to, page: 1, limit: 1 }),
      this.reports.getLowStockReport({ page: 1, limit: 5 }),
      this.reports.getDailySalesPurchasesSeries(from, to),
    ]);

    const recentSales: DashboardRecentInvoiceItem[] = salesReport.rows.map((s) => ({
      id: s.invoiceId,
      kind: 'SALE',
      invoiceNumber: s.invoiceNumber,
      invoiceDate: s.invoiceDate,
      partyName: s.customerName,
      totalAmount: s.totalAmount,
      paymentState: s.paymentState,
    }));

    const recentPurchases: DashboardRecentInvoiceItem[] = purchasesReport.rows.map((p) => ({
      id: p.invoiceId,
      kind: 'PURCHASE',
      invoiceNumber: p.invoiceNumber,
      invoiceDate: p.invoiceDate,
      partyName: p.supplierName,
      totalAmount: p.totalAmount,
      paymentState: p.paymentState,
    }));

    return {
      storeName: salesReport.header.storeName,
      currencyCode: salesReport.header.currencyCode,
      currencyName: salesReport.header.currencyName,
      period: {
        from: from.toISOString(),
        to: to.toISOString(),
      },
      kpis: {
        salesTotal: salesReport.summary.netSalesTotal,
        salesCount: salesReport.summary.invoiceCount,
        purchasesTotal: purchasesReport.summary.netPurchasesTotal,
        purchasesCount: purchasesReport.summary.invoiceCount,
        expensesTotal: expensesIncomeReport.summary.totalExpenses,
        otherIncomeTotal: expensesIncomeReport.summary.totalOtherIncome,
        cashboxBalance: cashboxReport.summary.closingBalance,
        customerReceivables: customerBalancesReport.summary.totalBalance,
        supplierPayables: supplierBalancesReport.summary.totalBalance,
        lowStockProductsCount: lowStockReport.summary.totalAlerts,
        inventoryValuation: inventoryReport.summary.totalStockValue,
        hasIncompleteCost: inventoryReport.summary.incompleteCostCount > 0,
      },
      dailySeries,
      lowStockPreview: lowStockReport.rows,
      recentInvoices: mergeAndSortRecentInvoices(recentSales, recentPurchases, 6),
    };
  }
}
