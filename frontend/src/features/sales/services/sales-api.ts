import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';
import type {
  PrintInvoicePayload,
  SalesInvoiceDto,
  SalesInvoicePayload,
} from '../types/sales.types';

export interface ListSalesParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  paymentState?: string;
  from?: string;
  to?: string;
}

export async function listSalesInvoices(params: ListSalesParams) {
  const res = await apiClient.get<ApiSuccess<SalesInvoiceDto[]>>(
    '/sales-invoices',
    { params },
  );
  return res.data;
}

export async function getSalesInvoice(id: string) {
  const res = await apiClient.get<ApiSuccess<SalesInvoiceDto>>(
    `/sales-invoices/${id}`,
  );
  return res.data.data;
}

export async function createSalesInvoice(payload: SalesInvoicePayload) {
  const res = await apiClient.post<ApiSuccess<SalesInvoiceDto>>(
    '/sales-invoices',
    payload,
  );
  return res.data.data;
}

export async function updateSalesInvoice(
  id: string,
  payload: SalesInvoicePayload,
) {
  const res = await apiClient.put<ApiSuccess<SalesInvoiceDto>>(
    `/sales-invoices/${id}`,
    payload,
  );
  return res.data.data;
}

export async function postSalesInvoice(
  id: string,
  payload: { paidAmount?: string; notes?: string; idempotencyKey?: string },
) {
  const res = await apiClient.post<ApiSuccess<SalesInvoiceDto>>(
    `/sales-invoices/${id}/post`,
    payload,
  );
  return res.data.data;
}

export async function cancelSalesInvoice(id: string, reason: string) {
  const res = await apiClient.post<ApiSuccess<SalesInvoiceDto>>(
    `/sales-invoices/${id}/cancel`,
    { reason },
  );
  return res.data.data;
}

export async function getSalesInvoicePrint(id: string) {
  const res = await apiClient.get<
    ApiSuccess<PrintInvoicePayload<SalesInvoiceDto>>
  >(`/sales-invoices/${id}/print`);
  return res.data.data;
}

export async function createCustomerReceipt(payload: {
  customerId: string;
  salesInvoiceId: string;
  amount: string;
  description?: string;
}) {
  const res = await apiClient.post<ApiSuccess<{ transactionNumber: string }>>(
    '/customer-receipts',
    payload,
  );
  return res.data.data;
}

export async function cancelCustomerReceipt(id: string, reason: string) {
  const res = await apiClient.post<ApiSuccess<{ id: string }>>(
    `/customer-receipts/${id}/cancel`,
    { reason },
  );
  return res.data.data;
}
