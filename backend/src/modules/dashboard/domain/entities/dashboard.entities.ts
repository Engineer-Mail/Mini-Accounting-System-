import type {
  DailySalesPurchasesPoint,
  LowStockReportRow,
} from '../../../reports/domain/entities/report.entities.js';

export interface DashboardRecentInvoiceItem {
  id: string;
  kind: 'SALE' | 'PURCHASE';
  invoiceNumber: string;
  invoiceDate: string;
  partyName: string;
  totalAmount: string;
  paymentState: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID';
}

export interface DashboardSummaryView {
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
  dailySeries: DailySalesPurchasesPoint[];
  lowStockPreview: LowStockReportRow[];
  recentInvoices: DashboardRecentInvoiceItem[];
}
