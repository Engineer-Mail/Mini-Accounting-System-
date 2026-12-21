import { apiClient } from '../../services/api/api-client';
import type { ApiSuccess } from '../../types/api.types';

export interface ProductLookup {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unitId: string;
  unitName: string;
  allowDecimals: boolean;
  sellingPrice: string;
  referenceCost: string;
  avgCost: string;
  reorderLevel: string;
  currentQuantity: string;
  isActive: boolean;
}

export interface PartyLookup {
  id: string;
  partyType: 'CUSTOMER' | 'SUPPLIER' | 'BOTH';
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  isActive: boolean;
}

export interface CashboxLookup {
  id: string;
  name: string;
  openingBalance: string;
  currentBalance: string;
  isActive: boolean;
}

export interface StoreSettingsLookup {
  id: string;
  storeName: string;
  currencyCode: string;
  currencyName: string;
  defaultReorderLevel: string;
  allowWalkInSales: boolean;
  storePhone: string | null;
  storeAddress: string | null;
  invoiceFooterNote: string | null;
}

export async function fetchActiveProducts(search?: string): Promise<ProductLookup[]> {
  const res = await apiClient.get<ApiSuccess<ProductLookup[]>>('/products', {
    params: { isActive: true, limit: 100, search: search || undefined },
  });
  return res.data.data;
}

export async function fetchActiveParties(
  type: 'CUSTOMER' | 'SUPPLIER',
  search?: string,
): Promise<PartyLookup[]> {
  const res = await apiClient.get<ApiSuccess<PartyLookup[]>>('/parties', {
    params: { type, isActive: true, limit: 100, search: search || undefined },
  });
  return res.data.data;
}

export async function fetchCashboxBalance(): Promise<CashboxLookup | null> {
  const res = await apiClient.get<ApiSuccess<CashboxLookup | null>>(
    '/cashbox/balance',
  );
  return res.data.data;
}
