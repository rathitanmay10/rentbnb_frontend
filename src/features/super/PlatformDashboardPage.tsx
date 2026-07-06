import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatCurrency } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert } from '@/components/ui/alert'
import { Building2, BookOpen, DollarSign } from 'lucide-react'

export default function PlatformDashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['platform-dashboard'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/dashboard/platform')
      if (res.error) throw new Error('Failed to load dashboard')
      return res.data
    },
  })

  const stats = [
    { label: 'Total Tenants', value: String(data?.total_tenants ?? '—'), icon: <Building2 className="h-5 w-5 text-blue-600" />, bgColor: 'bg-blue-50' },
    { label: 'Total Revenue', value: data?.total_revenue ? formatCurrency(parseFloat(String(data.total_revenue))) : '—', icon: <DollarSign className="h-5 w-5 text-yellow-600" />, bgColor: 'bg-yellow-50' },
    { label: 'Bookings', value: String(data?.bookings_in_range ?? '—'), icon: <BookOpen className="h-5 w-5 text-purple-600" />, bgColor: 'bg-purple-50' },
  ]

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold tracking-tight">Platform Overview</h1>
        <p className="text-sm text-gray-500 mt-1">System-wide performance metrics</p>
      </div>
      {isError && (
        <Alert variant="destructive" className="mb-4">Failed to load dashboard.</Alert>
      )}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {isLoading ? (
          Array.from({ length: 3 }).map((_, i) => (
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
