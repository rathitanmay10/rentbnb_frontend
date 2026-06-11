import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { Calendar, MapPin } from 'lucide-react'

type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'
const STATUS_VARIANT: Record<BookingStatus, 'warning' | 'success' | 'destructive' | 'default'> = {
  PENDING: 'warning', CONFIRMED: 'success', FAILED: 'destructive', CANCELLED: 'default',
}
const TABS = ['ALL', 'PENDING', 'CONFIRMED', 'CANCELLED', 'FAILED'] as const

export default function MyBookingsPage() {
  const [activeTab, setActiveTab] = useState<typeof TABS[number]>('ALL')
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['my-bookings', activeTab],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/bookings/my', {
        params: { query: { skip: 0, limit: 50, ...(activeTab !== 'ALL' && { status: activeTab as BookingStatus }) } },
      })
      return res.data
    },
  })

  const cancelMutation = useMutation({
    mutationFn: (id: string) => apiClient.POST('/api/v1/bookings/{booking_id}/cancel', { params: { path: { booking_id: id } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-bookings'] }),
  })

  const bookings = data?.data ?? []

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">My Bookings</h1>
      <div className="flex gap-2 mb-6 border-b border-gray-200">
        {TABS.map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === t ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'ALL' ? 'All' : t.charAt(0) + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>
      {isLoading && <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div>}
      {!isLoading && bookings.length === 0 && (
        <div className="text-center py-20">
          <p className="text-gray-400 mb-4">No bookings yet</p>
          <Link to="/properties" className="text-red-600 hover:underline text-sm">Browse properties</Link>
        </div>
      )}
      <div className="space-y-4">
        {bookings.map(b => (
          <Link key={b.id} to={`/bookings/${b.id}`} className="block">
            <div className="bg-white rounded-lg border border-gray-200 p-5 hover:shadow-md transition-shadow">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-gray-900">
                    {(b as { property?: { title?: string } }).property?.title ?? `Booking ${b.id.slice(0, 8)}`}
                  </h3>
                  <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                    <span className="flex items-center gap-1"><Calendar size={12} />{formatDate(b.check_in)} → {formatDate(b.check_out)}</span>
                    {(b as { property?: { city?: string } }).property?.city && (
                      <span className="flex items-center gap-1"><MapPin size={12} />{(b as { property?: { city?: string } }).property!.city}</span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <Badge variant={STATUS_VARIANT[b.status as BookingStatus]}>{b.status}</Badge>
                  <p className="text-sm font-medium mt-1">{formatCurrency(b.total_amount)}</p>
                </div>
              </div>
              {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                <div className="flex justify-end mt-3">
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={cancelMutation.isPending}
                    onClick={(e) => { e.preventDefault(); e.stopPropagation(); if (confirm('Cancel this booking?')) cancelMutation.mutate(b.id) }}
                  >
                    Cancel booking
                  </Button>
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
