import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';

export interface UserRoleRef {
  id: string;
  code: string;
  name: string;
}

export interface UserItem {
  id: string;
  username: string;
  displayName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  roles: UserRoleRef[];
}

export const usersApi = {
  list: async (params: {
    page?: number;
    limit?: number;
    q?: string;
    isActive?: boolean;
  }) => {
    const res = await apiClient.get<ApiSuccess<UserItem[]>>('/users', {
      params,
    });
    return res.data;
  },
  create: async (payload: {
    username: string;
    password: string;
    displayName: string;
    roleIds?: string[];
  }) => {
    const res = await apiClient.post<ApiSuccess<UserItem>>('/users', payload);
    return res.data.data;
  },
  update: async (
    id: string,
    payload: { displayName?: string; password?: string },
  ) => {
    const res = await apiClient.patch<ApiSuccess<UserItem>>(
      `/users/${id}`,
      payload,
    );
    return res.data.data;
  },
  setActivation: async (id: string, isActive: boolean) => {
    const res = await apiClient.patch<ApiSuccess<UserItem>>(
      `/users/${id}/activation`,
      { isActive },
    );
    return res.data.data;
  },
  assignRoles: async (id: string, roleIds: string[]) => {
    const res = await apiClient.put<ApiSuccess<UserItem>>(
      `/users/${id}/roles`,
      { roleIds },
    );
    return res.data.data;
  },
};
