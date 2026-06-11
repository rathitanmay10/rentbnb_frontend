import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export type UserRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'MANAGER' | 'GUEST'

export interface User {
  id: string
  email: string
  username: string
  role: UserRole
  tenant_id: string | null
  is_active: boolean
  is_verified: boolean
  first_name?: string | null
  last_name?: string | null
}

interface AuthState {
  access: string | null
  refresh: string | null
  tenantId: string | null
  user: User | null
  setTokens: (access: string, refresh: string) => void
  setTenantId: (id: string) => void
  setUser: (user: User) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      access: null,
      refresh: null,
      tenantId: (import.meta.env.VITE_TENANT_ID as string) ?? null,
      user: null,
      setTokens: (access, refresh) => set({ access, refresh }),
      setTenantId: (tenantId) => set({ tenantId }),
      setUser: (user) => set({ user }),
      clearAuth: () => set({ access: null, refresh: null, user: null }),
    }),
    {
      name: 'rentbnb-auth',
      // tenantId intentionally NOT persisted — always re-init from VITE_TENANT_ID on load,
      // so a super-admin login (which clears it) never leaks into the next session.
      partialize: (s) => ({
        access: s.access,
        refresh: s.refresh,
        user: s.user,
      }),
    }
  )
)
