import { apiClient } from '../../../services/api/api-client';
import type { ApiMeta, ApiSuccess } from '../../../types/api.types';
import type {
  CashboxReportRow,
  CashboxReportSummary,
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
  ReportEnvelope,
  SalesReportRow,
  SalesReportSummary,
} from '../types/reports.types';

export interface ReportApiResult<TSummary, TRow> {
  data: ReportEnvelope<TSummary, TRow>;
  meta: ApiMeta;
}

export async function fetchSalesReport(params: {
  from?: string;
  to?: string;
  customerId?: string;
  productId?: string;
  includeCancelled?: boolean;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<SalesReportSummary, SalesReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<SalesReportSummary, SalesReportRow>>
  >('/reports/sales', { params });
  return res.data;
}

export async function fetchPurchasesReport(params: {
  from?: string;
  to?: string;
  supplierId?: string;
  productId?: string;
  includeCancelled?: boolean;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<PurchasesReportSummary, PurchasesReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<PurchasesReportSummary, PurchasesReportRow>>
  >('/reports/purchases', { params });
  return res.data;
}

export async function fetchExpensesIncomesReport(params: {
  from?: string;
  to?: string;
  type?: 'ALL' | 'EXPENSE' | 'OTHER_INCOME';
  search?: string;
  page?: number;
  limit?: number;
}): Promise<
  ReportApiResult<ExpensesIncomeReportSummary, ExpensesIncomeReportRow>
> {
  const res = await apiClient.get<
    ApiSuccess<
      ReportEnvelope<ExpensesIncomeReportSummary, ExpensesIncomeReportRow>
    >
  >('/reports/expenses-incomes', { params });
  return res.data;
}

export async function fetchCustomerBalancesReport(params: {
  asOf?: string;
  search?: string;
  onlyWithBalance?: boolean;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<PartyBalancesSummary, PartyBalanceReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<PartyBalancesSummary, PartyBalanceReportRow>>
  >('/reports/customer-balances', { params });
  return res.data;
}

export async function fetchSupplierBalancesReport(params: {
  asOf?: string;
  search?: string;
  onlyWithBalance?: boolean;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<PartyBalancesSummary, PartyBalanceReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<PartyBalancesSummary, PartyBalanceReportRow>>
  >('/reports/supplier-balances', { params });
  return res.data;
}

export async function fetchCashboxReport(params: {
  from?: string;
  to?: string;
  direction?: 'IN' | 'OUT' | '';
  sourceType?: string;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<CashboxReportSummary, CashboxReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<CashboxReportSummary, CashboxReportRow>>
  >('/reports/cashbox', {
    params: {
      ...params,
      direction: params.direction || undefined,
      sourceType: params.sourceType || undefined,
    },
  });
  return res.data;
}

export async function fetchInventoryReport(params: {
  from?: string;
  to?: string;
  search?: string;
  productId?: string;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<InventoryReportSummary, InventoryReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<InventoryReportSummary, InventoryReportRow>>
  >('/reports/inventory', { params });
  return res.data;
}

export async function fetchLowStockReport(params: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<ReportApiResult<LowStockReportSummary, LowStockReportRow>> {
  const res = await apiClient.get<
    ApiSuccess<ReportEnvelope<LowStockReportSummary, LowStockReportRow>>
  >('/reports/low-stock', { params });
  return res.data;
}
