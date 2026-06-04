import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatCurrency } from '@/lib/utils'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Building2, Calendar, CheckCircle, DollarSign } from 'lucide-react'

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/dashboard/tenant' as never)
      return (res.data ?? {}) as Record<string, unknown>
    },
  })

  const stats = [
    { label: 'Total Properties', value: String(data?.total_properties ?? data?.properties_count ?? '—'), icon: <Building2 className="text-blue-500" /> },
    { label: 'Total Bookings', value: String(data?.total_bookings ?? data?.bookings_count ?? '—'), icon: <Calendar className="text-purple-500" /> },
    { label: 'Active Bookings', value: String(data?.active_bookings ?? data?.confirmed_bookings ?? '—'), icon: <CheckCircle className="text-green-500" /> },
    { label: 'Revenue', value: data?.total_revenue ? formatCurrency(String(data.total_revenue)) : '—', icon: <DollarSign className="text-yellow-500" /> },
  ]

  if (isLoading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {stats.map(s => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-gray-500">{s.label}</p>
                  <p className="text-2xl font-bold mt-1">{s.value}</p>
                </div>
                <div className="h-10 w-10 rounded-full bg-gray-50 flex items-center justify-center">{s.icon}</div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
