import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Button } from '@/components/ui/button'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'

type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'
const STATUS_VARIANT: Record<BookingStatus, 'warning' | 'success' | 'destructive' | 'default'> = {
  PENDING: 'warning', CONFIRMED: 'success', FAILED: 'destructive', CANCELLED: 'default',
}

export default function AdminBookingsPage() {
  const [status, setStatus] = useState<string>('')
  const qc = useQueryClient()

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
    mutationFn: (id: string) => apiClient.POST('/api/v1/bookings/{booking_id}/cancel', { params: { path: { booking_id: id } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-bookings'] }),
  })

  const bookings = data?.data ?? []

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Bookings</h1>
        <Select value={status} onChange={e => setStatus(e.target.value)} className="w-40">
          <option value="">All statuses</option>
          <option value="PENDING">Pending</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="CANCELLED">Cancelled</option>
          <option value="FAILED">Failed</option>
        </Select>
      </div>
      {isLoading ? <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div> : (
        <div className="bg-white rounded-lg border border-gray-200">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Property</TableHead>
                <TableHead>Check-in</TableHead>
                <TableHead>Check-out</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.map(b => (
                <TableRow key={b.id}>
                  <TableCell className="font-medium">{(b as { property?: { title?: string } }).property?.title ?? b.property_id.slice(0, 8)}</TableCell>
                  <TableCell>{formatDate(b.check_in)}</TableCell>
                  <TableCell>{formatDate(b.check_out)}</TableCell>
                  <TableCell><Badge variant={STATUS_VARIANT[b.status as BookingStatus]}>{b.status}</Badge></TableCell>
                  <TableCell>{formatCurrency(b.total_amount)}</TableCell>
                  <TableCell>
                    {b.status === 'PENDING' && (
                      <Button variant="destructive" size="sm" onClick={() => { if (confirm('Cancel booking?')) cancelMutation.mutate(b.id) }}>Cancel</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {bookings.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-gray-400 py-8">No bookings</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
