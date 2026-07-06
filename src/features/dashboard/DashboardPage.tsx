import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatCurrency } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert } from '@/components/ui/alert'
import { Building2, Calendar, CheckCircle, Users, DollarSign } from 'lucide-react'

export default function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/dashboard/tenant')
      if (res.error) throw new Error('Failed to load dashboard')
      return res.data
    },
  })

  const { data: propsData, isError: isPropsError } = useQuery({
    queryKey: ['dashboard-properties-count'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/own', { params: { query: { skip: 0, limit: 10 } } })
      if (res.error) throw new Error('Failed to load dashboard')
      return res.data
    },
  })

  const hasError = isError || isPropsError

  const stats = [
    { label: 'Total Properties', value: String(propsData?.total ?? '—'), icon: <Building2 className="h-5 w-5 text-blue-600" />, bgColor: 'bg-blue-50' },
    { label: 'Live Bookings', value: String(data?.live_bookings ?? '—'), icon: <Calendar className="h-5 w-5 text-purple-600" />, bgColor: 'bg-purple-50' },
    { label: 'Active Check-ins', value: String(data?.active_checkins ?? '—'), icon: <CheckCircle className="h-5 w-5 text-green-600" />, bgColor: 'bg-green-50' },
    { label: 'Active Guests', value: String(data?.active_guests ?? '—'), icon: <Users className="h-5 w-5 text-orange-600" />, bgColor: 'bg-orange-50' },
    { label: 'Revenue', value: data?.total_revenue != null ? formatCurrency(String(data.total_revenue)) : '—', icon: <DollarSign className="h-5 w-5 text-yellow-600" />, bgColor: 'bg-yellow-50' },
  ]

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">Overview of your properties and bookings</p>
      </div>
      {hasError && (
        <Alert variant="destructive" className="mb-4">Failed to load dashboard.</Alert>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="rounded-xl border border-gray-200 shadow-sm">
              <CardContent className="p-6">
                <div className="space-y-3">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-8 w-16" />
                </div>
              </CardContent>
            </Card>
          ))
        ) : (
          stats.map(s => (
            <Card key={s.label} className="rounded-xl border border-gray-200 shadow-sm hover:shadow-md hover:border-gray-300 transition-all">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-500">{s.label}</p>
                    <p className="text-3xl font-bold mt-2">{s.value}</p>
                  </div>
                  <div className={`${s.bgColor} rounded-lg p-2 flex items-center justify-center`}>{s.icon}</div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  )
}
