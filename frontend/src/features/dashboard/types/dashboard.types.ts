import type { LowStockReportRow } from '../../reports/types/reports.types';

export interface DailySeriesPoint {
  date: string;
  salesTotal: string;
  purchasesTotal: string;
}

export interface DashboardRecentInvoice {
  id: string;
  kind: 'SALE' | 'PURCHASE';
  invoiceNumber: string;
  invoiceDate: string;
  partyName: string;
  totalAmount: string;
  paymentState: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID';
}

export interface DashboardSummary {
  storeName: string;
  currencyCode: string;
  currencyName: string;
  period: {
    from: string;
    to: string;
  };
  kpis: {
    salesTotal: string;
    salesCount: number;
    purchasesTotal: string;
    purchasesCount: number;
    expensesTotal: string;
    otherIncomeTotal: string;
    cashboxBalance: string;
    customerReceivables: string;
    supplierPayables: string;
    lowStockProductsCount: number;
    inventoryValuation: string;
    hasIncompleteCost: boolean;
  };
  dailySeries: DailySeriesPoint[];
  lowStockPreview: LowStockReportRow[];
  recentInvoices: DashboardRecentInvoice[];
}
