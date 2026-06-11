import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useAuthStore } from '@/store/auth'
import { apiClient } from '@/api/client'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import {
  Home, Building2, Calendar, LayoutDashboard,
  Users, LogOut, ShieldCheck, BookOpen, Star, Settings,
} from 'lucide-react'

export function AppLayout() {
  const { user, isGuest, hasAdminAccess, isSuperAdmin, isTenantAdmin } = useAuth()
  const { refresh, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  async function handleLogout() {
    if (refresh) {
      await apiClient.POST('/api/v1/auth/logout', { body: { refresh } }).catch(() => {})
    }
    clearAuth()
    navigate('/login')
  }

  return (
    <div className="flex min-h-screen bg-gray-50">
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col fixed h-full z-10">
        <div className="p-6 border-b border-gray-200">
          <Link to="/" className="text-xl font-bold text-red-600">RentBnB</Link>
        </div>
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {isGuest && (
            <>
              <NavItem to="/properties" icon={<Home size={16} />} label="Browse" active={location.pathname.startsWith('/properties')} />
              <NavItem to="/bookings" icon={<Calendar size={16} />} label="My Bookings" active={location.pathname.startsWith('/bookings')} />
            </>
          )}
          {hasAdminAccess && (
            <>
              <NavItem to="/dashboard" icon={<LayoutDashboard size={16} />} label="Dashboard" active={location.pathname === '/dashboard'} />
              <NavItem to="/admin/properties" icon={<Building2 size={16} />} label="Properties" active={location.pathname.startsWith('/admin/properties')} />
              <NavItem to="/admin/bookings" icon={<BookOpen size={16} />} label="Bookings" active={location.pathname === '/admin/bookings'} />
              {isTenantAdmin && (
                <NavItem to="/admin/users" icon={<Users size={16} />} label="Users" active={location.pathname === '/admin/users'} />
              )}
              <NavItem to="/admin/amenities" icon={<Star size={16} />} label="Amenities" active={location.pathname === '/admin/amenities'} />
            </>
          )}
          {isSuperAdmin && (
            <>
              <NavItem to="/super/dashboard" icon={<LayoutDashboard size={16} />} label="Platform" active={location.pathname === '/super/dashboard'} />
              <NavItem to="/super/tenants" icon={<ShieldCheck size={16} />} label="Tenants" active={location.pathname === '/super/tenants'} />
              <NavItem to="/super/users" icon={<Users size={16} />} label="All Users" active={location.pathname === '/super/users'} />
              <NavItem to="/super/amenities" icon={<Star size={16} />} label="Amenities" active={location.pathname === '/super/amenities'} />
            </>
          )}
          <NavItem to="/settings" icon={<Settings size={16} />} label="Settings" active={location.pathname === '/settings'} />
        </nav>
        <div className="p-4 border-t border-gray-200">
          <p className="text-xs text-gray-500 mb-1 truncate">{user?.email}</p>
          <p className="text-xs text-gray-400 mb-3 capitalize">{user?.role?.toLowerCase().replace('_', ' ')}</p>
          <Button variant="ghost" size="sm" className="w-full justify-start gap-2 text-gray-600" onClick={handleLogout}>
            <LogOut size={14} /> Logout
          </Button>
        </div>
      </aside>
      <main className="flex-1 ml-64 overflow-auto min-h-screen">
        <Outlet />
      </main>
    </div>
  )
}

function NavItem({ to, icon, label, active }: { to: string; icon: React.ReactNode; label: string; active: boolean }) {
  return (
    <Link
      to={to}
      className={cn(
        'flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors',
        active ? 'bg-red-50 text-red-700 font-medium' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
      )}
    >
      {icon} {label}
    </Link>
  )
}
