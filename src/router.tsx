import { createBrowserRouter, Navigate } from 'react-router-dom'
import { lazy, Suspense } from 'react'
import { Spinner } from '@/components/ui/spinner'
import { AppLayout } from '@/components/layouts/AppLayout'
import { PublicLayout } from '@/components/layouts/PublicLayout'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import { useAuth } from '@/hooks/useAuth'
import NotFound from '@/pages/NotFound'
import Forbidden from '@/pages/Forbidden'

const LoginPage = lazy(() => import('@/features/auth/LoginPage'))
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage'))
const VerifyEmailPage = lazy(() => import('@/features/auth/VerifyEmailPage'))
const ForgotPasswordPage = lazy(() => import('@/features/auth/ForgotPasswordPage'))
const ResetPasswordPage = lazy(() => import('@/features/auth/ResetPasswordPage'))
const PropertyBrowsePage = lazy(() => import('@/features/properties/PropertyBrowsePage'))
const PropertyDetailPage = lazy(() => import('@/features/properties/PropertyDetailPage'))
const MyBookingsPage = lazy(() => import('@/features/bookings/MyBookingsPage'))
const BookingDetailPage = lazy(() => import('@/features/bookings/BookingDetailPage'))
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const AdminPropertiesPage = lazy(() => import('@/features/admin/AdminPropertiesPage'))
const PropertyFormPage = lazy(() => import('@/features/admin/PropertyFormPage'))
const AdminBookingsPage = lazy(() => import('@/features/admin/AdminBookingsPage'))
const AdminUsersPage = lazy(() => import('@/features/admin/AdminUsersPage'))
const AdminAmenitiesPage = lazy(() => import('@/features/admin/AdminAmenitiesPage'))
const TenantsPage = lazy(() => import('@/features/super/TenantsPage'))
const SuperUsersPage = lazy(() => import('@/features/super/SuperUsersPage'))
const PlatformDashboardPage = lazy(() => import('@/features/super/PlatformDashboardPage'))
const SettingsPage = lazy(() => import('@/features/settings/SettingsPage'))

function S({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="flex items-center justify-center py-20"><Spinner className="h-8 w-8" /></div>}>
      {children}
    </Suspense>
  )
}

function HomeRedirect() {
  const { isAuthenticated, role } = useAuth()
  if (!isAuthenticated) return <Navigate to="/properties" replace />
  if (role === 'GUEST') return <Navigate to="/properties" replace />
  if (role === 'TENANT_ADMIN' || role === 'MANAGER') return <Navigate to="/dashboard" replace />
  if (role === 'SUPER_ADMIN') return <Navigate to="/super/dashboard" replace />
  return <Navigate to="/properties" replace />
}

export const router = createBrowserRouter([
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomeRedirect /> },
      { path: 'login', element: <S><LoginPage /></S> },
      { path: 'register', element: <S><RegisterPage /></S> },
      { path: 'verify-email', element: <S><VerifyEmailPage /></S> },
      { path: 'forgot-password', element: <S><ForgotPasswordPage /></S> },
      { path: 'reset-password', element: <S><ResetPasswordPage /></S> },
      { path: 'properties', element: <S><PropertyBrowsePage /></S> },
      { path: 'properties/:id', element: <S><PropertyDetailPage /></S> },
      { path: '403', element: <Forbidden /> },
      { path: '*', element: <NotFound /> },
    ],
  },
  {
    path: '/',
    element: <ProtectedRoute><AppLayout /></ProtectedRoute>,
    children: [
      {
        path: 'bookings',
        element: <ProtectedRoute roles={['GUEST']}><S><MyBookingsPage /></S></ProtectedRoute>,
      },
      {
        path: 'bookings/:id',
        element: <ProtectedRoute roles={['GUEST', 'MANAGER', 'TENANT_ADMIN']}><S><BookingDetailPage /></S></ProtectedRoute>,
      },
      {
        path: 'dashboard',
        element: <ProtectedRoute roles={['TENANT_ADMIN', 'MANAGER']}><S><DashboardPage /></S></ProtectedRoute>,
      },
      {
        path: 'admin/properties',
        element: <ProtectedRoute roles={['TENANT_ADMIN', 'MANAGER']}><S><AdminPropertiesPage /></S></ProtectedRoute>,
      },
      {
        path: 'admin/properties/new',
        element: <ProtectedRoute roles={['TENANT_ADMIN', 'MANAGER']}><S><PropertyFormPage /></S></ProtectedRoute>,
      },
      {
        path: 'admin/properties/:id/edit',
        element: <ProtectedRoute roles={['TENANT_ADMIN', 'MANAGER']}><S><PropertyFormPage /></S></ProtectedRoute>,
      },
      {
        path: 'admin/bookings',
        element: <ProtectedRoute roles={['TENANT_ADMIN', 'MANAGER']}><S><AdminBookingsPage /></S></ProtectedRoute>,
      },
      {
        path: 'admin/users',
        element: <ProtectedRoute roles={['TENANT_ADMIN']}><S><AdminUsersPage /></S></ProtectedRoute>,
      },
      {
        path: 'admin/amenities',
        element: <ProtectedRoute roles={['TENANT_ADMIN', 'MANAGER']}><S><AdminAmenitiesPage /></S></ProtectedRoute>,
      },
      {
        path: 'super/amenities',
        element: <ProtectedRoute roles={['SUPER_ADMIN']}><S><AdminAmenitiesPage /></S></ProtectedRoute>,
      },
      {
        path: 'super/dashboard',
        element: <ProtectedRoute roles={['SUPER_ADMIN']}><S><PlatformDashboardPage /></S></ProtectedRoute>,
      },
      {
        path: 'super/tenants',
        element: <ProtectedRoute roles={['SUPER_ADMIN']}><S><TenantsPage /></S></ProtectedRoute>,
      },
      {
        path: 'super/users',
        element: <ProtectedRoute roles={['SUPER_ADMIN']}><S><SuperUsersPage /></S></ProtectedRoute>,
      },
      {
        path: 'settings',
        element: <S><SettingsPage /></S>,
      },
    ],
  },
])
