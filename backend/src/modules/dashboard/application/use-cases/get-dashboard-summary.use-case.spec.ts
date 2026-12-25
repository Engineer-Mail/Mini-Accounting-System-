import { describe, expect, it, vi } from 'vitest';
import type { ReportsUseCases } from '../../../reports/application/use-cases/reports.use-cases.js';
import { GetDashboardSummaryUseCase } from './get-dashboard-summary.use-case.js';

describe('GetDashboardSummaryUseCase', () => {
  it('reconciles every dashboard KPI 1:1 with the corresponding report summaries', async () => {
    const header = {
      reportCode: 'SALES',
      reportTitle: 'تقرير المبيعات',
      storeName: 'متجر المحاسبة المصغر',
      storePhone: null,
      storeAddress: null,
      currencyCode: 'YER',
      currencyName: 'ريال يمني',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-22T23:59:59.999Z',
      appliedFilters: {},
      generatedAt: new Date().toISOString(),
    };

    const reportsMock = {
      getSalesReport: vi.fn(async () => ({
        header,
        summary: {
          invoiceCount: 3,
          grossSubtotal: '10000.00',
          totalDiscount: '500.00',
          netSalesTotal: '9500.00',
          totalCollected: '7000.00',
          totalOutstanding: '2500.00',
          cancelledCount: 1,
          cancelledTotal: '1200.00',
        },
        rows: [
          {
            invoiceId: 's1',
            invoiceNumber: 'S-2026-000001',
            invoiceDate: '2026-12-20T10:00:00.000Z',
            customerId: 'c1',
            customerName: 'عميل 1',
            status: 'POSTED',
            paymentState: 'PARTIALLY_PAID' as const,
            subtotal: '9500.00',
            discountAmount: '0.00',
            totalAmount: '9500.00',
            paidAmount: '7000.00',
            remainingAmount: '2500.00',
            cancellationReason: null,
          },
        ],
        disclaimer: null,
      })),
      getPurchasesReport: vi.fn(async () => ({
        header,
        summary: {
          invoiceCount: 2,
          grossSubtotal: '6000.00',
          totalDiscount: '0.00',
          netPurchasesTotal: '6000.00',
          totalPaid: '4000.00',
          totalOutstanding: '2000.00',
          cancelledCount: 0,
          cancelledTotal: '0.00',
        },
        rows: [],
        disclaimer: null,
      })),
      getExpensesIncomeReport: vi.fn(async () => ({
        header,
        summary: {
          expenseCount: 1,
          totalExpenses: '750.00',
          otherIncomeCount: 1,
          totalOtherIncome: '250.00',
          netFlow: '-500.00',
        },
        rows: [],
        disclaimer: null,
      })),
      getCashboxReport: vi.fn(async () => ({
        header,
        summary: {
          cashboxName: 'الصندوق الرئيسي',
          openingBalance: '5000.00',
          totalReceipts: '7250.00',
          totalPayments: '4750.00',
          closingBalance: '7500.00',
          movementCount: 4,
        },
        rows: [],
        disclaimer: null,
      })),
      getCustomerBalancesReport: vi.fn(async () => ({
        header,
        summary: { partiesCount: 1, totalBalance: '2500.00' },
        rows: [],
        disclaimer: null,
      })),
      getSupplierBalancesReport: vi.fn(async () => ({
        header,
        summary: { partiesCount: 1, totalBalance: '2000.00' },
        rows: [],
        disclaimer: null,
      })),
      getInventoryReport: vi.fn(async () => ({
        header,
        summary: {
          productCount: 10,
          totalQuantityIn: '50.000',
          totalQuantityOut: '20.000',
          totalStockValue: '18500.00',
          lowStockCount: 2,
          incompleteCostCount: 0,
        },
        rows: [],
        disclaimer: null,
      })),
      getLowStockReport: vi.fn(async () => ({
        header,
        summary: { totalAlerts: 2, outOfStockCount: 1, lowStockCount: 1 },
        rows: [],
        disclaimer: null,
      })),
      getDailySalesPurchasesSeries: vi.fn(async () => [
        { date: '2026-12-20', salesTotal: '9500.00', purchasesTotal: '6000.00' },
      ]),
    } as unknown as ReportsUseCases;

    const useCase = new GetDashboardSummaryUseCase(reportsMock);
    const result = await useCase.execute('2026-12-01', '2026-12-22');

    expect(result.kpis).toEqual({
      salesTotal: '9500.00',
      salesCount: 3,
      purchasesTotal: '6000.00',
      purchasesCount: 2,
      expensesTotal: '750.00',
      otherIncomeTotal: '250.00',
      cashboxBalance: '7500.00',
      customerReceivables: '2500.00',
      supplierPayables: '2000.00',
      lowStockProductsCount: 2,
      inventoryValuation: '18500.00',
      hasIncompleteCost: false,
    });
    expect(result.recentInvoices).toHaveLength(1);
    expect(result.dailySeries).toHaveLength(1);
  });
});
