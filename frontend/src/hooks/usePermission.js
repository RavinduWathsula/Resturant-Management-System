import { useAuth } from '../context/AuthContext';

export function usePermission() {
  const { hasPermission, hasAnyPermission, user } = useAuth();
  return {
    can: hasPermission,
    canAny: hasAnyPermission,
    roleName: user?.role?.name || null,
  };
}
