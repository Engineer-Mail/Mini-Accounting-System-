import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { apiClient } from '../../../services/api/api-client';
import {
  clearStoredTokens,
  fetchMeRequest,
  loadStoredTokens,
  loginRequest,
  logoutRequest,
  refreshRequest,
  saveStoredTokens,
} from '../services/auth-api';
import type { AuthUser } from '../types/auth.types';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  hasPermission: (permission: string) => boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Shared promise prevents parallel 401s from rotating the same refresh token twice.
  const refreshPromiseRef = useRef<Promise<string> | null>(null);

  useEffect(() => {
    const reqId = apiClient.interceptors.request.use((config) => {
      const tokens = loadStoredTokens();
      if (tokens?.accessToken) {
        config.headers.Authorization = `Bearer ${tokens.accessToken}`;
      }
      return config;
    });

    const resId = apiClient.interceptors.response.use(
      (response) => response,
      async (error) => {
        const original = error.config as {
          _retry?: boolean;
          url?: string;
          headers: Record<string, string>;
        };
        const isAuthEndpoint =
          original?.url?.includes('/auth/login') ||
          original?.url?.includes('/auth/refresh');

        if (
          error.response?.status === 401 &&
          original &&
          !original._retry &&
          !isAuthEndpoint
        ) {
          original._retry = true;
          const stored = loadStoredTokens();
          if (stored?.refreshToken) {
            try {
              if (!refreshPromiseRef.current) {
                refreshPromiseRef.current = refreshRequest(stored.refreshToken)
                  .then((refreshed) => {
                    saveStoredTokens({
                      accessToken: refreshed.accessToken,
                      refreshToken: refreshed.refreshToken,
                    });
                    setUser(refreshed.user);
                    return refreshed.accessToken;
                  })
                  .finally(() => {
                    refreshPromiseRef.current = null;
                  });
              }

              const newAccessToken = await refreshPromiseRef.current;
              original.headers.Authorization = `Bearer ${newAccessToken}`;
              return apiClient(original);
            } catch {
              clearStoredTokens();
              setUser(null);
            }
          }
        }
        return Promise.reject(error);
      },
    );

    return () => {
      apiClient.interceptors.request.eject(reqId);
      apiClient.interceptors.response.eject(resId);
    };
  }, []);

  useEffect(() => {
    let active = true;
    const bootstrap = async () => {
      const tokens = loadStoredTokens();
      if (!tokens) {
        if (active) setIsLoading(false);
        return;
      }
      try {
        const profile = await fetchMeRequest();
        if (active) setUser(profile);
      } catch {
        clearStoredTokens();
        if (active) setUser(null);
      } finally {
        if (active) setIsLoading(false);
      }
    };
    void bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    const result = await loginRequest(username, password);
    saveStoredTokens({
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    });
    setUser(result.user);
  }, []);

  const logout = useCallback(async () => {
    const tokens = loadStoredTokens();
    try {
      if (tokens) await logoutRequest(tokens.refreshToken);
    } catch {
      // Ignore network errors during logout; clear local tokens regardless.
    } finally {
      clearStoredTokens();
      setUser(null);
    }
  }, []);

  const hasPermission = useCallback(
    (permission: string) => user?.permissions.includes(permission) ?? false,
    [user],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      isAuthenticated: Boolean(user),
      hasPermission,
      login,
      logout,
    }),
    [user, isLoading, hasPermission, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
