import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import type { UserRole } from '@/store/auth'

interface Props {
  children: React.ReactNode
  roles?: UserRole[]
  redirectTo?: string
}

export function ProtectedRoute({ children, roles, redirectTo = '/login' }: Props) {
  const { isAuthenticated, role } = useAuth()
  const location = useLocation()
  if (!isAuthenticated) return <Navigate to={redirectTo} state={{ from: location }} replace />
  if (roles && role && !roles.includes(role)) return <Navigate to="/403" replace />
  return <>{children}</>
}
