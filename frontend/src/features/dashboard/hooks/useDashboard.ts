import { useQuery } from '@tanstack/react-query';
import { fetchDashboardSummary } from '../services/dashboard-api';

export function useDashboardSummary(params: { from?: string; to?: string }) {
  return useQuery({
    queryKey: ['dashboard', 'summary', params],
    queryFn: () => fetchDashboardSummary(params),
  });
}
