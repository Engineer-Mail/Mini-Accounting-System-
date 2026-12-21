import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';
import type { PrintInvoicePayload } from '../../sales/types/sales.types';
import type {
  PurchaseInvoiceDto,
  PurchaseInvoicePayload,
} from '../types/purchases.types';

export interface ListPurchasesParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  paymentState?: string;
  from?: string;
  to?: string;
}

export async function listPurchaseInvoices(params: ListPurchasesParams) {
  const res = await apiClient.get<ApiSuccess<PurchaseInvoiceDto[]>>(
    '/purchase-invoices',
    { params },
  );
  return res.data;
}

export async function getPurchaseInvoice(id: string) {
  const res = await apiClient.get<ApiSuccess<PurchaseInvoiceDto>>(
    `/purchase-invoices/${id}`,
  );
  return res.data.data;
}

export async function createPurchaseInvoice(payload: PurchaseInvoicePayload) {
  const res = await apiClient.post<ApiSuccess<PurchaseInvoiceDto>>(
    '/purchase-invoices',
    payload,
  );
  return res.data.data;
}

export async function updatePurchaseInvoice(
  id: string,
  payload: PurchaseInvoicePayload,
) {
  const res = await apiClient.put<ApiSuccess<PurchaseInvoiceDto>>(
    `/purchase-invoices/${id}`,
    payload,
  );
  return res.data.data;
}

export async function postPurchaseInvoice(
  id: string,
  payload: { paidAmount?: string; notes?: string; idempotencyKey?: string },
) {
  const res = await apiClient.post<ApiSuccess<PurchaseInvoiceDto>>(
    `/purchase-invoices/${id}/post`,
    payload,
  );
  return res.data.data;
}

export async function cancelPurchaseInvoice(id: string, reason: string) {
  const res = await apiClient.post<ApiSuccess<PurchaseInvoiceDto>>(
    `/purchase-invoices/${id}/cancel`,
    { reason },
  );
  return res.data.data;
}

export async function getPurchaseInvoicePrint(id: string) {
  const res = await apiClient.get<
    ApiSuccess<PrintInvoicePayload<PurchaseInvoiceDto>>
  >(`/purchase-invoices/${id}/print`);
  return res.data.data;
}

export async function createSupplierPayment(payload: {
  supplierId: string;
  purchaseInvoiceId: string;
  amount: string;
  description?: string;
}) {
  const res = await apiClient.post<ApiSuccess<{ transactionNumber: string }>>(
    '/supplier-payments',
    payload,
  );
  return res.data.data;
}

export async function cancelSupplierPayment(id: string, reason: string) {
  const res = await apiClient.post<ApiSuccess<{ id: string }>>(
    `/supplier-payments/${id}/cancel`,
    { reason },
  );
  return res.data.data;
}
