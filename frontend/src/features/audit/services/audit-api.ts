import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';

export interface AuditLogItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string | null;
  reason: string | null;
  requestId: string | null;
  beforeData: Record<string, unknown> | null;
  afterData: Record<string, unknown> | null;
  createdAt: string;
  actor: {
    id: string;
    username: string;
    displayName: string;
  } | null;
}

export const auditApi = {
  list: async (params: {
    page?: number;
    limit?: number;
    entityType?: string;
    action?: string;
    from?: string;
    to?: string;
    search?: string;
  }) => {
    const res = await apiClient.get<ApiSuccess<AuditLogItem[]>>('/audit-logs', {
      params,
    });
    return res.data;
  },
};
