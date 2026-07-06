import { Link, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '@/hooks/useAuth'
import { useAuthStore } from '@/store/auth'
import { apiClient } from '@/api/client'

export function PublicLayout() {
  const { isAuthenticated, user } = useAuth()
  const { refresh, clearAuth } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = async () => {
    if (refresh) {
      await apiClient.POST('/api/v1/auth/logout', { body: { refresh } }).catch(() => {})
    }
    clearAuth()
    navigate('/login')
  }
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white/80 backdrop-blur-sm border-b border-gray-200 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <Link to="/" className="text-xl font-bold text-red-600">RentBnB</Link>
        <nav className="flex items-center gap-4">
          <Link to="/properties" className="text-sm text-gray-600 hover:text-gray-900">Browse</Link>
          {!isAuthenticated ? (
            <>
              <Link to="/login" className="text-sm border border-gray-300 rounded-md px-3 py-1.5 text-gray-700 hover:bg-gray-50">Login</Link>
              <Link to="/register" className="text-sm bg-red-600 text-white rounded-md px-3 py-1.5 hover:bg-red-700">Sign up</Link>
            </>
          ) : (
            <>
              <Link to="/bookings" className="text-sm text-gray-600 hover:text-gray-900">My Bookings</Link>
              <span className="text-xs text-gray-500">{user?.email}</span>
              <button onClick={handleLogout} className="text-sm bg-red-600 text-white rounded-md px-3 py-1.5 hover:bg-red-700">Logout</button>
            </>
          )}
        </nav>
      </header>
      <Outlet />
    </div>
  )
}
