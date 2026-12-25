import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';
import type {
  InvoiceNumberingSettings,
  StoreSettings,
  UpdateInvoiceNumberingPayload,
  UpdateStoreSettingsPayload,
} from '../types/settings.types';

export async function fetchStoreSettings(): Promise<StoreSettings> {
  const res = await apiClient.get<ApiSuccess<StoreSettings>>('/settings/store');
  return res.data.data;
}

export async function updateStoreSettings(
  payload: UpdateStoreSettingsPayload,
): Promise<StoreSettings> {
  const res = await apiClient.put<ApiSuccess<StoreSettings>>(
    '/settings/store',
    payload,
  );
  return res.data.data;
}

export async function fetchInvoiceNumbering(
  year?: number,
): Promise<InvoiceNumberingSettings> {
  const res = await apiClient.get<ApiSuccess<InvoiceNumberingSettings>>(
    '/settings/invoice-numbering',
    { params: year ? { year } : undefined },
  );
  return res.data.data;
}

export async function updateInvoiceNumbering(
  payload: UpdateInvoiceNumberingPayload,
): Promise<InvoiceNumberingSettings> {
  const res = await apiClient.put<ApiSuccess<InvoiceNumberingSettings>>(
    '/settings/invoice-numbering',
    payload,
  );
  return res.data.data;
}
