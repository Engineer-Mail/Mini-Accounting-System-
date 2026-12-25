import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';

export interface RoleItem {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  permissions: string[];
}

export interface PermissionItem {
  id: string;
  code: string;
  name: string;
  module: string;
}

export const rolesApi = {
  listRoles: async () => {
    const res = await apiClient.get<ApiSuccess<RoleItem[]>>('/roles');
    return res.data.data;
  },
  listPermissions: async () => {
    const res =
      await apiClient.get<ApiSuccess<PermissionItem[]>>('/permissions');
    return res.data.data;
  },
  createRole: async (payload: {
    code: string;
    name: string;
    description?: string | null;
    permissionCodes: string[];
  }) => {
    const res = await apiClient.post<ApiSuccess<RoleItem>>('/roles', payload);
    return res.data.data;
  },
  updateRole: async (
    id: string,
    payload: {
      name?: string;
      description?: string | null;
      permissionCodes?: string[];
    },
  ) => {
    const res = await apiClient.patch<ApiSuccess<RoleItem>>(
      `/roles/${id}`,
      payload,
    );
    return res.data.data;
  },
};
