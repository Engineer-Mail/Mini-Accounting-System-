import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';
import type { DashboardSummary } from '../types/dashboard.types';

export async function fetchDashboardSummary(params: {
  from?: string;
  to?: string;
}): Promise<DashboardSummary> {
  const res = await apiClient.get<ApiSuccess<DashboardSummary>>('/dashboard', {
    params: {
      from: params.from || undefined,
      to: params.to || undefined,
    },
  });
  return res.data.data;
}
