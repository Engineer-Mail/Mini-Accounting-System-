import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';

export interface CashboxItem {
  id: string;
  name: string;
  openingBalance: string;
  openingDate: string;
  currentBalance: string;
  isActive: boolean;
  currencyCode: string;
}

export interface CashboxBalanceSummary {
  cashboxId: string;
  name: string;
  openingBalance: string;
  totalIn: string;
  totalOut: string;
  currentBalance: string;
  currencyCode: string;
}

export interface CashboxTransactionItem {
  id: string;
  cashboxId: string;
  transactionDate: string;
  direction: 'IN' | 'OUT';
  amount: string;
  balanceAfter: string;
  sourceType: string;
  sourceId: string;
  description: string;
  reversalOfId: string | null;
  createdAt: string;
}

export interface CashboxStatement {
  cashboxId: string;
  cashboxName: string;
  currencyCode: string;
  from: string | null;
  to: string | null;
  openingBalance: string;
  totalIn: string;
  totalOut: string;
  closingBalance: string;
  summaryBySource: Array<{
    sourceType: string;
    totalIn: string;
    totalOut: string;
    count: number;
  }>;
  lines: Array<{
    id: string;
    transactionDate: string;
    direction: 'IN' | 'OUT';
    amount: string;
    runningBalance: string;
    sourceType: string;
    sourceId: string;
    description: string;
    reversalOfId: string | null;
  }>;
}

export interface CategoryItem {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
}

export interface ExpenseItem {
  id: string;
  expenseNumber: string;
  expenseCategoryId: string;
  categoryName: string;
  cashboxId: string;
  cashboxName: string;
  expenseDate: string;
  amount: string;
  paymentMethod: string;
  description: string;
  status: 'POSTED' | 'CANCELLED';
  cancellationReason: string | null;
  createdAt: string;
}

export interface OtherIncomeItem {
  id: string;
  incomeNumber: string;
  incomeCategoryId: string;
  categoryName: string;
  cashboxId: string;
  cashboxName: string;
  incomeDate: string;
  amount: string;
  source: string;
  paymentMethod: string;
  description: string;
  status: 'POSTED' | 'CANCELLED';
  cancellationReason: string | null;
  createdAt: string;
}

export interface PaginatedResult<T> {
  items: T[];
  meta: { page: number; limit: number; total: number; totalPages: number };
}

export const SOURCE_TYPE_LABELS: Record<string, string> = {
  OPENING_BALANCE: 'رصيد افتتاحي',
  SALES_RECEIPT: 'قبض فاتورة بيع',
  CUSTOMER_COLLECTION: 'تحصيل من عميل',
  PURCHASE_PAYMENT: 'دفع فاتورة شراء',
  SUPPLIER_PAYMENT: 'سداد لمورد',
  EXPENSE: 'مصروف',
  OTHER_INCOME: 'إيراد آخر',
  ADJUSTMENT: 'تسوية صندوق',
  REVERSAL: 'عكس حركة',
};

export const cashboxApi = {
  listCashboxes: async () => {
    const res = await apiClient.get<ApiSuccess<CashboxItem[]>>('/cashboxes');
    return res.data.data;
  },
  getBalance: async (id: string) => {
    const res = await apiClient.get<ApiSuccess<CashboxBalanceSummary>>(
      `/cashboxes/${id}/balance`,
    );
    return res.data.data;
  },
  listTransactions: async (
    id: string,
    params: {
      from?: string;
      to?: string;
      direction?: string;
      sourceType?: string;
      search?: string;
      page?: number;
      limit?: number;
    },
  ) => {
    const res = await apiClient.get<
      ApiSuccess<PaginatedResult<CashboxTransactionItem>>
    >(`/cashboxes/${id}/transactions`, { params });
    return res.data.data;
  },
  getStatement: async (id: string, params: { from?: string; to?: string }) => {
    const res = await apiClient.get<ApiSuccess<CashboxStatement>>(
      `/cashboxes/${id}/statement`,
      { params },
    );
    return res.data.data;
  },
  postOpeningBalance: async (
    id: string,
    payload: { amount: string; openingDate?: string; description?: string },
  ) => {
    const res = await apiClient.post<
      ApiSuccess<{ transactionId: string; balanceAfter: string }>
    >(`/cashboxes/${id}/opening-balance`, payload);
    return res.data.data;
  },
  postAdjustment: async (
    id: string,
    payload: {
      direction: 'IN' | 'OUT';
      amount: string;
      reason: string;
      transactionDate?: string;
    },
  ) => {
    const res = await apiClient.post<
      ApiSuccess<{ transactionId: string; balanceAfter: string }>
    >(`/cashboxes/${id}/adjustments`, payload);
    return res.data.data;
  },

  // Expense categories & expenses
  listExpenseCategories: async (activeOnly = false) => {
    const res = await apiClient.get<ApiSuccess<CategoryItem[]>>(
      '/expense-categories',
      { params: activeOnly ? { activeOnly: 'true' } : undefined },
    );
    return res.data.data;
  },
  createExpenseCategory: async (payload: {
    name: string;
    description?: string;
  }) => {
    const res = await apiClient.post<ApiSuccess<CategoryItem>>(
      '/expense-categories',
      payload,
    );
    return res.data.data;
  },
  listExpenses: async (params: {
    status?: string;
    from?: string;
    to?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<ApiSuccess<PaginatedResult<ExpenseItem>>>(
      '/expenses',
      { params },
    );
    return res.data.data;
  },
  createExpense: async (payload: {
    expenseCategoryId: string;
    cashboxId?: string;
    expenseDate: string;
    amount: string;
    description: string;
    paymentMethod?: string;
  }) => {
    const res = await apiClient.post<ApiSuccess<ExpenseItem>>(
      '/expenses',
      payload,
    );
    return res.data.data;
  },
  cancelExpense: async (id: string, reason: string) => {
    const res = await apiClient.post<ApiSuccess<ExpenseItem>>(
      `/expenses/${id}/cancel`,
      { reason },
    );
    return res.data.data;
  },

  // Income categories & other incomes
  listIncomeCategories: async (activeOnly = false) => {
    const res = await apiClient.get<ApiSuccess<CategoryItem[]>>(
      '/income-categories',
      { params: activeOnly ? { activeOnly: 'true' } : undefined },
    );
    return res.data.data;
  },
  createIncomeCategory: async (payload: {
    name: string;
    description?: string;
  }) => {
    const res = await apiClient.post<ApiSuccess<CategoryItem>>(
      '/income-categories',
      payload,
    );
    return res.data.data;
  },
  listOtherIncomes: async (params: {
    status?: string;
    from?: string;
    to?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<
      ApiSuccess<PaginatedResult<OtherIncomeItem>>
    >('/other-incomes', { params });
    return res.data.data;
  },
  createOtherIncome: async (payload: {
    incomeCategoryId: string;
    cashboxId?: string;
    incomeDate: string;
    amount: string;
    source: string;
    description: string;
    paymentMethod?: string;
  }) => {
    const res = await apiClient.post<ApiSuccess<OtherIncomeItem>>(
      '/other-incomes',
      payload,
    );
    return res.data.data;
  },
  cancelOtherIncome: async (id: string, reason: string) => {
    const res = await apiClient.post<ApiSuccess<OtherIncomeItem>>(
      `/other-incomes/${id}/cancel`,
      { reason },
    );
    return res.data.data;
  },
};
