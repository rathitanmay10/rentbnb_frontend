import { useAuthStore, type UserRole } from '@/store/auth'

export function useAuth() {
  const user = useAuthStore((s) => s.user)
  const access = useAuthStore((s) => s.access)
  const clearAuth = useAuthStore((s) => s.clearAuth)

  return {
    user,
    isAuthenticated: !!access && !!user,
    role: user?.role as UserRole | null,
    isGuest: user?.role === 'GUEST',
    isTenantAdmin: user?.role === 'TENANT_ADMIN',
    isManager: user?.role === 'MANAGER',
    isSuperAdmin: user?.role === 'SUPER_ADMIN',
    hasAdminAccess: user?.role === 'TENANT_ADMIN' || user?.role === 'MANAGER',
    logout: clearAuth,
  }
}
