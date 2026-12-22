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
  ReportPayload,
  SalesReportRow,
  SalesReportSummary,
} from '../entities/report.entities.js';

export const REPORTS_REPOSITORY = Symbol('REPORTS_REPOSITORY');

export interface SalesReportFilter {
  from: Date;
  to: Date;
  customerId?: string;
  productId?: string;
  includeCancelled?: boolean;
  page: number;
  limit: number;
}

export interface PurchasesReportFilter {
  from: Date;
  to: Date;
  supplierId?: string;
  productId?: string;
  includeCancelled?: boolean;
  page: number;
  limit: number;
}

export interface ExpensesIncomeReportFilter {
  from: Date;
  to: Date;
  type?: 'ALL' | 'EXPENSE' | 'OTHER_INCOME';
  search?: string;
  page: number;
  limit: number;
}

export interface PartyBalancesReportFilter {
  asOf: Date;
  search?: string;
  onlyWithBalance?: boolean;
  page: number;
  limit: number;
}

export interface CashboxReportFilter {
  from: Date;
  to: Date;
  direction?: 'IN' | 'OUT';
  sourceType?: string;
  page: number;
  limit: number;
}

export interface InventoryReportFilter {
  from: Date;
  to: Date;
  categoryId?: string;
  productId?: string;
  search?: string;
  isActive?: boolean;
  page: number;
  limit: number;
}

export interface LowStockReportFilter {
  categoryId?: string;
  search?: string;
  page: number;
  limit: number;
}

export interface ReportsRepository {
  getSalesReport(
    filter: SalesReportFilter,
  ): Promise<
    ReportPayload<SalesReportSummary, SalesReportRow, { cancelledRows: SalesReportRow[] }>
  >;
  getPurchasesReport(
    filter: PurchasesReportFilter,
  ): Promise<
    ReportPayload<
      PurchasesReportSummary,
      PurchasesReportRow,
      { cancelledRows: PurchasesReportRow[] }
    >
  >;
  getExpensesIncomeReport(
    filter: ExpensesIncomeReportFilter,
  ): Promise<ReportPayload<ExpensesIncomeReportSummary, ExpensesIncomeReportRow>>;
  getCustomerBalancesReport(
    filter: PartyBalancesReportFilter,
  ): Promise<ReportPayload<PartyBalancesSummary, PartyBalanceReportRow>>;
  getSupplierBalancesReport(
    filter: PartyBalancesReportFilter,
  ): Promise<ReportPayload<PartyBalancesSummary, PartyBalanceReportRow>>;
  getCashboxReport(
    filter: CashboxReportFilter,
  ): Promise<ReportPayload<CashboxReportSummary, CashboxReportRow>>;
  getInventoryReport(
    filter: InventoryReportFilter,
  ): Promise<ReportPayload<InventoryReportSummary, InventoryReportRow>>;
  getLowStockReport(
    filter: LowStockReportFilter,
  ): Promise<ReportPayload<LowStockReportSummary, LowStockReportRow>>;
  getDailySalesPurchasesSeries(
    from: Date,
    to: Date,
  ): Promise<DailySalesPurchasesPoint[]>;
}
