import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';
import type { AuthTokensResponse, AuthUser } from '../types/auth.types';

export const TOKEN_STORAGE_KEY = 'mini_acc_tokens';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export function loadStoredTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredTokens>;
    if (!parsed.accessToken || !parsed.refreshToken) return null;
    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
    };
  } catch {
    return null;
  }
}

export function saveStoredTokens(tokens: StoredTokens): void {
  localStorage.setItem(TOKEN_STORAGE_KEY, JSON.stringify(tokens));
}

export function clearStoredTokens(): void {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
}

export async function loginRequest(username: string, password: string) {
  const res = await apiClient.post<ApiSuccess<AuthTokensResponse>>(
    '/auth/login',
    { username, password },
  );
  return res.data.data;
}

export async function refreshRequest(refreshToken: string) {
  const res = await apiClient.post<ApiSuccess<AuthTokensResponse>>(
    '/auth/refresh',
    { refreshToken },
  );
  return res.data.data;
}

export async function logoutRequest(refreshToken?: string) {
  await apiClient.post('/auth/logout', { refreshToken });
}

export async function fetchMeRequest() {
  const res = await apiClient.get<ApiSuccess<AuthUser>>('/auth/me');
  return res.data.data;
}
