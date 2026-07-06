import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/react-query'
import { apiClient, unwrap } from '@/api/client'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button, buttonVariants } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Calendar, CalendarX, MapPin } from 'lucide-react'

type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'
const STATUS_VARIANT: Record<BookingStatus, 'warning' | 'success' | 'destructive' | 'default'> = {
  PENDING: 'warning', CONFIRMED: 'success', FAILED: 'destructive', CANCELLED: 'default',
}
const TABS = ['ALL', 'PENDING', 'CONFIRMED', 'CANCELLED', 'FAILED'] as const

export default function MyBookingsPage() {
  const [activeTab, setActiveTab] = useState<typeof TABS[number]>('ALL')
  const [confirmId, setConfirmId] = useState<string | null>(null)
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
    mutationFn: async (id: string) => unwrap(await apiClient.POST('/api/v1/bookings/{booking_id}/cancel', { params: { path: { booking_id: id } } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['my-bookings'] }); setConfirmId(null) },
  })

  const bookings = data?.data ?? []

  const propertyIds = [...new Set(bookings.map(b => b.property_id))]
  const propertyResults = useQueries({
    queries: propertyIds.map(pid => ({
      queryKey: ['property', pid],
      queryFn: async () => (await apiClient.GET('/api/v1/properties/{property_id}', { params: { path: { property_id: pid } } })).data,
    })),
  })
  const propertyMap = new Map(propertyIds.map((pid, i) => [pid, propertyResults[i].data]))

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">My Bookings</h1>
        <p className="text-sm text-gray-500 mt-1">View and manage all your property reservations.</p>
      </div>

      <div className="flex gap-2 border-b border-gray-200">
        {TABS.map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${activeTab === t ? 'border-red-600 text-red-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'ALL' ? 'All' : t.charAt(0) + t.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {isLoading && (
        <div className="space-y-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between">
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-5 w-1/3" />
                  <Skeleton className="h-4 w-1/2" />
                </div>
                <div className="space-y-2 items-end flex flex-col">
                  <Skeleton className="h-5 w-20" />
                  <Skeleton className="h-4 w-16" />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && bookings.length === 0 && (
        <EmptyState
          icon={CalendarX}
          title="No bookings yet"
          description="You haven't made any reservations. Start by browsing available properties."
          action={
            <Link to="/properties" className={buttonVariants({ size: 'sm' })}>Browse properties</Link>
          }
        />
      )}

      {!isLoading && bookings.length > 0 && (
        <div className="space-y-4">
          {bookings.map(b => (
            <Link key={b.id} to={`/bookings/${b.id}`} className="block">
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm p-5 hover:shadow-md hover:border-gray-300 transition-all">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-900">
                      {propertyMap.get(b.property_id)?.name ?? `Booking ${b.id.slice(0, 8)}`}
                    </h3>
                    <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                      <span className="flex items-center gap-1"><Calendar size={12} />{formatDate(b.check_in)} → {formatDate(b.check_out)}</span>
                      {propertyMap.get(b.property_id)?.city && (
                        <span className="flex items-center gap-1"><MapPin size={12} />{propertyMap.get(b.property_id)?.city}</span>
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
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setConfirmId(b.id) }}
                    >
                      Cancel booking
                    </Button>
                  </div>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmId !== null}
        title="Cancel this booking?"
        description="This action cannot be undone. The booking will be marked as cancelled."
        confirmLabel="Yes, cancel"
        loading={cancelMutation.isPending}
        onConfirm={() => { if (confirmId) cancelMutation.mutate(confirmId) }}
        onCancel={() => setConfirmId(null)}
      />
    </div>
  )
}
