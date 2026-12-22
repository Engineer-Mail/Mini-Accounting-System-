import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';
import type { PaginatedResult } from '../../cashbox/services/cashbox-api';

export interface DebtsSummary {
  totalReceivables: string;
  totalPayables: string;
  netPosition: string;
  customerDebtorsCount: number;
  supplierCreditorsCount: number;
  currencyCode: string;
}

export interface PartyDebtRow {
  partyId: string;
  name: string;
  phone: string | null;
  partyType: string;
  isActive: boolean;
  receivableBalance: string;
  payableBalance: string;
  balance: string;
}

export interface PartyStatement {
  partyId: string;
  partyName: string;
  partyType: string;
  phone: string | null;
  currencyCode: string;
  from: string | null;
  to: string | null;
  openingReceivable: string;
  openingPayable: string;
  closingReceivable: string;
  closingPayable: string;
  totalReceivableDelta: string;
  totalPayableDelta: string;
  netBalance: string;
  lines: Array<{
    id: string;
    entryDate: string;
    entryType: string;
    description: string;
    receivableDelta: string;
    payableDelta: string;
    runningReceivable: string;
    runningPayable: string;
    sourceType: string;
    sourceId: string;
    reversalOfId: string | null;
  }>;
}

export interface PaymentTransactionRow {
  id: string;
  transactionNumber: string;
  transactionType: 'RECEIPT' | 'PAYMENT';
  partyId: string | null;
  partyName: string;
  cashboxName: string;
  transactionDate: string;
  amount: string;
  paymentMethod: string;
  description: string | null;
  status: 'POSTED' | 'CANCELLED';
  cancellationReason: string | null;
  allocations: Array<{
    id: string;
    invoiceType: 'SALES' | 'PURCHASE';
    invoiceId: string | null;
    invoiceNumber: string | null;
    allocatedAmount: string;
  }>;
}

export const debtsApi = {
  getSummary: async () => {
    const res =
      await apiClient.get<ApiSuccess<DebtsSummary>>('/debts/summary');
    return res.data.data;
  },
  listCustomerDebts: async (params: {
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<ApiSuccess<PaginatedResult<PartyDebtRow>>>(
      '/debts/customers',
      { params },
    );
    return res.data.data;
  },
  listSupplierDebts: async (params: {
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<ApiSuccess<PaginatedResult<PartyDebtRow>>>(
      '/debts/suppliers',
      { params },
    );
    return res.data.data;
  },
  getPartyStatement: async (
    partyId: string,
    params: { from?: string; to?: string },
  ) => {
    const res = await apiClient.get<ApiSuccess<PartyStatement>>(
      `/parties/${partyId}/statement`,
      { params },
    );
    return res.data.data;
  },
  listPaymentTransactions: async (params: {
    transactionType?: string;
    status?: string;
    from?: string;
    to?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get<
      ApiSuccess<PaginatedResult<PaymentTransactionRow>>
    >('/payment-transactions', { params });
    return res.data.data;
  },
};
