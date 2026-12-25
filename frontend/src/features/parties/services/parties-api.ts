import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';

export type PartyType = 'CUSTOMER' | 'SUPPLIER' | 'BOTH';

export interface PartyItem {
  id: string;
  partyType: PartyType;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  receivableBalance: string;
  payableBalance: string;
  netBalance: string;
  createdAt: string;
}

export const partiesApi = {
  list: async (params: {
    page?: number;
    limit?: number;
    search?: string;
    type?: string;
    isActive?: string;
  }) => {
    const res = await apiClient.get<ApiSuccess<PartyItem[]>>('/parties', {
      params,
    });
    return res.data;
  },
  create: async (payload: {
    partyType: PartyType;
    name: string;
    phone?: string;
    email?: string;
    address?: string;
    notes?: string;
  }) => {
    const res = await apiClient.post<ApiSuccess<PartyItem>>('/parties', payload);
    return res.data.data;
  },
  update: async (
    id: string,
    payload: {
      partyType?: PartyType;
      name?: string;
      phone?: string | null;
      email?: string | null;
      address?: string | null;
      notes?: string | null;
    },
  ) => {
    const res = await apiClient.put<ApiSuccess<PartyItem>>(
      `/parties/${id}`,
      payload,
    );
    return res.data.data;
  },
  setStatus: async (id: string, isActive: boolean) => {
    const res = await apiClient.patch<ApiSuccess<PartyItem>>(
      `/parties/${id}/status`,
      { isActive },
    );
    return res.data.data;
  },
  postOpeningBalance: async (
    id: string,
    payload: {
      kind: 'RECEIVABLE' | 'PAYABLE';
      amount: string;
      entryDate?: string;
      note: string;
    },
  ) => {
    const res = await apiClient.post<ApiSuccess<{ entryId: string }>>(
      `/parties/${id}/opening-balance`,
      payload,
    );
    return res.data.data;
  },
};
