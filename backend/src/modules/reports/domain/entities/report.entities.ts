import type { PaginationMeta } from '../../../../shared/application/dto/pagination.dto.js';

export interface ReportHeader {
  reportCode: string;
  reportTitle: string;
  storeName: string;
  storePhone: string | null;
  storeAddress: string | null;
  currencyCode: string;
  currencyName: string;
  from: string | null;
  to: string | null;
  appliedFilters: Record<string, string | boolean | null>;
  generatedAt: string;
}

export interface ReportPayload<TSummary, TRow, TExtra = undefined> {
  header: ReportHeader;
  summary: TSummary;
  rows: TRow[];
  disclaimer: string | null;
  extra?: TExtra;
  pagination?: PaginationMeta;
}

export interface SalesReportRow {
  invoiceId: string;
  invoiceNumber: string;
  invoiceDate: string;
  customerId: string | null;
  customerName: string;
  status: string;
  paymentState: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID';
  subtotal: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  cancellationReason: string | null;
}

export interface SalesReportSummary {
  invoiceCount: number;
  grossSubtotal: string;
  totalDiscount: string;
  netSalesTotal: string;
  totalCollected: string;
  totalOutstanding: string;
  cancelledCount: number;
  cancelledTotal: string;
}

export interface PurchasesReportRow {
  invoiceId: string;
  invoiceNumber: string;
  supplierInvoiceNumber: string | null;
  invoiceDate: string;
  supplierId: string;
  supplierName: string;
  status: string;
  paymentState: 'PAID' | 'PARTIALLY_PAID' | 'UNPAID';
  subtotal: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  remainingAmount: string;
  cancellationReason: string | null;
}

export interface PurchasesReportSummary {
  invoiceCount: number;
  grossSubtotal: string;
  totalDiscount: string;
  netPurchasesTotal: string;
  totalPaid: string;
  totalOutstanding: string;
  cancelledCount: number;
  cancelledTotal: string;
}

export interface ExpensesIncomeReportRow {
  id: string;
  date: string;
  type: 'EXPENSE' | 'OTHER_INCOME';
  categoryName: string | null;
  source: string | null;
  description: string;
  amount: string;
  referenceId: string;
  createdByName: string | null;
}

export interface ExpensesIncomeReportSummary {
  expenseCount: number;
  totalExpenses: string;
  otherIncomeCount: number;
  totalOtherIncome: string;
  netFlow: string;
}

export interface PartyBalanceReportRow {
  partyId: string;
  partyName: string;
  partyType: string;
  phone: string | null;
  balance: string;
  isActive: boolean;
}

export interface PartyBalancesSummary {
  partiesCount: number;
  totalBalance: string;
}

export interface CashboxReportRow {
  id: string;
  transactionDate: string;
  direction: 'IN' | 'OUT';
  amount: string;
  balanceAfter: string;
  sourceType: string;
  sourceId: string;
  description: string;
  reversalOfId: string | null;
  createdByName: string | null;
}

export interface CashboxReportSummary {
  cashboxName: string;
  openingBalance: string;
  totalReceipts: string;
  totalPayments: string;
  closingBalance: string;
  movementCount: number;
}

export interface InventoryReportRow {
  productId: string;
  productCode: string;
  productName: string;
  categoryName: string | null;
  unitName: string;
  openingQuantity: string;
  quantityIn: string;
  quantityOut: string;
  closingQuantity: string;
  avgUnitCost: string;
  stockValue: string;
  hasIncompleteCost: boolean;
  reorderLevel: string;
  isLowStock: boolean;
}

export interface InventoryReportSummary {
  productCount: number;
  totalQuantityIn: string;
  totalQuantityOut: string;
  totalStockValue: string;
  lowStockCount: number;
  incompleteCostCount: number;
}

export interface LowStockReportRow {
  productId: string;
  productCode: string;
  productName: string;
  categoryName: string | null;
  unitName: string;
  currentQuantity: string;
  reorderLevel: string;
  shortfall: string;
  status: 'OUT_OF_STOCK' | 'LOW_STOCK';
}

export interface LowStockReportSummary {
  totalAlerts: number;
  outOfStockCount: number;
  lowStockCount: number;
}

export interface DailySalesPurchasesPoint {
  date: string;
  salesTotal: string;
  purchasesTotal: string;
}
