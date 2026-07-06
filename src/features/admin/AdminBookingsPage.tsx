import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient, useQueries } from '@tanstack/react-query'
import { apiClient, unwrap } from '@/api/client'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { CalendarX, MessageSquare } from 'lucide-react'

type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'
const STATUS_VARIANT: Record<BookingStatus, 'warning' | 'success' | 'destructive' | 'default'> = {
  PENDING: 'warning', CONFIRMED: 'success', FAILED: 'destructive', CANCELLED: 'default',
}

export default function AdminBookingsPage() {
  const [status, setStatus] = useState<string>('')
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const qc = useQueryClient()
  const navigate = useNavigate()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-bookings', status],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/bookings/my', {
        params: { query: { skip: 0, limit: 50, ...(status && { status: status as BookingStatus }) } },
      })
      return res.data
    },
  })

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await apiClient.POST('/api/v1/bookings/{booking_id}/cancel', { params: { path: { booking_id: id } } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-bookings'] }); setConfirmId(null) },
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
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Bookings</h1>
          <p className="text-sm text-gray-500 mt-0.5">View and manage all guest bookings</p>
        </div>
        <Select value={status} onChange={e => setStatus(e.target.value)} className="w-40">
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="FAILED">Failed</option>
        </Select>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Property</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Check-in</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Check-out</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Status</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Amount</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-28 rounded-md" /></TableCell>
                </TableRow>
              ))
            ) : bookings.length === 0 ? (
              <TableRow>
                <TableCell colSpan={6} className="p-0">
                  <EmptyState
                    icon={CalendarX}
                    title="No bookings found"
                    description="No bookings match the selected status filter."
                  />
                </TableCell>
              </TableRow>
            ) : (
              bookings.map(b => (
                <TableRow key={b.id} className="hover:bg-gray-50 transition-colors">
                  <TableCell className="font-medium">{propertyMap.get(b.property_id)?.name ?? b.property_id.slice(0, 8)}</TableCell>
                  <TableCell>{formatDate(b.check_in)}</TableCell>
                  <TableCell>{formatDate(b.check_out)}</TableCell>
                  <TableCell><Badge variant={STATUS_VARIANT[b.status as BookingStatus]}>{b.status}</Badge></TableCell>
                  <TableCell>{formatCurrency(b.total_amount)}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" onClick={() => navigate(`/bookings/${b.id}`)}><MessageSquare size={14} className="mr-1" />View / Chat</Button>
                      {(b.status === 'PENDING' || b.status === 'CONFIRMED') && (
                        <Button variant="destructive" size="sm" onClick={() => setConfirmId(b.id)}>Cancel</Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={confirmId !== null}
        title="Cancel booking?"
        description="This action cannot be undone. The booking will be marked as cancelled."
        confirmLabel="Cancel booking"
        loading={cancelMutation.isPending}
        onConfirm={() => confirmId && cancelMutation.mutate(confirmId)}
        onCancel={() => setConfirmId(null)}
      />
    </div>
  )
}
