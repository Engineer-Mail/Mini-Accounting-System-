import { useAuth } from '../features/auth/context/AuthContext';

export function usePermission(permission: string): boolean {
  const { hasPermission } = useAuth();
  return hasPermission(permission);
}

export function useAnyPermission(permissions: string[]): boolean {
  const { hasPermission } = useAuth();
  return permissions.length === 0 || permissions.some((p) => hasPermission(p));
}
