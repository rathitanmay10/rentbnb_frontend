import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient, unwrap } from '@/api/client'
import { useAuth } from '@/hooks/useAuth'
import { useBookingChat, type ChatMessage } from '@/hooks/useBookingChat'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Modal } from '@/components/ui/modal'
import { Send, Wifi, WifiOff, Star } from 'lucide-react'

type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'
const STATUS_VARIANT: Record<BookingStatus, 'warning' | 'success' | 'destructive' | 'default'> = {
  PENDING: 'warning', CONFIRMED: 'success', FAILED: 'destructive', CANCELLED: 'default',
}

type PropertyReview = {
  id: string
  rating: number
  comment?: string | null
  guest_id: string
  booking_id: string
  created_at: string
  updated_at: string
}

function StarRating({ value, onChange, readonly }: { value: number; onChange?: (v: number) => void; readonly?: boolean }) {
  const [hovered, setHovered] = useState(0)
  return (
    <div className="flex gap-1">
      {[1, 2, 3, 4, 5].map(n => (
        <button
          key={n}
          type="button"
          disabled={readonly}
          onClick={() => onChange?.(n)}
          onMouseEnter={() => !readonly && setHovered(n)}
          onMouseLeave={() => !readonly && setHovered(0)}
          className={readonly ? 'cursor-default' : 'cursor-pointer focus:outline-none'}
        >
          <Star
            size={20}
            className={
              n <= (hovered || value)
                ? 'fill-yellow-400 text-yellow-400'
                : 'fill-transparent text-gray-300'
            }
          />
        </button>
      ))}
    </div>
  )
}

export default function BookingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, isGuest } = useAuth()
  const qc = useQueryClient()
  const [msg, setMsg] = useState('')
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Cancel confirm dialog
  const [confirmCancel, setConfirmCancel] = useState(false)
  const [confirmDeleteReview, setConfirmDeleteReview] = useState(false)

  // Review state
  const [reviewError, setReviewError] = useState('')
  const [writeRating, setWriteRating] = useState(5)
  const [writeComment, setWriteComment] = useState('')
  const [editOpen, setEditOpen] = useState(false)
  const [editRating, setEditRating] = useState(5)
  const [editComment, setEditComment] = useState('')

  const { data: booking, isLoading } = useQuery({
    queryKey: ['booking', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/bookings/{booking_id}', { params: { path: { booking_id: id! } } })
      return res.data
    },
    enabled: !!id,
    // While the booking is PENDING, poll so the status flips to CONFIRMED/FAILED once the
    // backend reconciliation task verifies the Razorpay payment.
    refetchInterval: (query) => (query.state.data?.status === 'PENDING' ? 3000 : false),
  })

  const { data: paymentData } = useQuery({
    queryKey: ['booking-payment', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/payments/booking/{booking_id}', { params: { path: { booking_id: id! } } })
      return res.data
    },
    enabled: !!id && booking?.status === 'PENDING',
    refetchInterval: booking?.status === 'PENDING' ? 3000 : false,
    select: (d) => {
      const payments = (d as { data?: { status: string }[] }).data ?? []
      return payments.find(p => p.status === 'PAID')
    },
  })

  const { data: historyData } = useQuery({
    queryKey: ['booking-messages', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/bookings/{booking_id}/messages', { params: { path: { booking_id: id! }, query: { skip: 0, limit: 50 } } })
      return res.data
    },
    enabled: !!id,
  })

  const { messages: wsMessages, send, connected, error: wsError } = useBookingChat(id ?? '')

  useEffect(() => {
    if (historyData) {
      const raw = ((historyData as { data?: unknown[] }).data ?? []) as ChatMessage[]
      // API returns messages latest-first; chat renders oldest→newest (scrolls to bottom).
      setAllMessages([...raw].reverse())
    }
  }, [historyData])

  useEffect(() => {
    if (wsMessages.length > 0) {
      setAllMessages(prev => {
        const existingIds = new Set(prev.map(m => m.id))
        const newOnes = wsMessages.filter(m => !existingIds.has(m.id))
        return [...prev, ...newOnes]
      })
    }
  }, [wsMessages])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [allMessages])

  useEffect(() => {
    if (paymentData) {
      qc.invalidateQueries({ queryKey: ['booking', id] })
    }
  }, [paymentData, id, qc])

  const cancelMutation = useMutation({
    mutationFn: async () => unwrap(await apiClient.POST('/api/v1/bookings/{booking_id}/cancel', { params: { path: { booking_id: id! } } })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['booking', id] })
      setConfirmCancel(false)
    },
  })

  // Review queries & mutations
  const propertyId = booking?.property_id ?? ''

  const { data: property } = useQuery({
    queryKey: ['property', propertyId],
    queryFn: async () => (await apiClient.GET('/api/v1/properties/{property_id}', { params: { path: { property_id: propertyId } } })).data,
    enabled: !!propertyId,
  })

  const { data: reviewsData } = useQuery({
    queryKey: ['booking-review', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/{property_id}/reviews', {
        params: { path: { property_id: propertyId }, query: { skip: 0, limit: 50 } },
      })
      return res.data
    },
    enabled: !!booking && !!propertyId && isGuest,
  })

  const reviews = ((reviewsData as { data?: PropertyReview[] } | undefined)?.data ?? []) as PropertyReview[]
  const myReview = reviews.find(r => r.booking_id === booking?.id)

  const createReviewMutation = useMutation({
    mutationFn: async ({ rating, comment }: { rating: number; comment?: string }) =>
      unwrap(await apiClient.POST('/api/v1/bookings/{booking_id}/reviews', {
        params: { path: { booking_id: id! } },
        body: { rating, comment },
      })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['booking-review', id] })
      setReviewError('')
      setWriteRating(5)
      setWriteComment('')
    },
    onError: (e: Error) => setReviewError(e.message),
  })

  const editReviewMutation = useMutation({
    mutationFn: async ({ reviewId, rating, comment }: { reviewId: string; rating: number; comment?: string }) =>
      unwrap(await apiClient.PATCH('/api/v1/reviews/{review_id}', {
        params: { path: { review_id: reviewId } },
        body: { rating, comment },
      })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['booking-review', id] })
      setReviewError('')
      setEditOpen(false)
    },
    onError: (e: Error) => setReviewError(e.message),
  })

  const deleteReviewMutation = useMutation({
    mutationFn: async (reviewId: string) =>
      unwrap(await apiClient.DELETE('/api/v1/reviews/{review_id}', {
        params: { path: { review_id: reviewId } },
      })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['booking-review', id] })
      setConfirmDeleteReview(false)
    },
    onError: (e: Error) => setReviewError(e.message),
  })

  function openEdit() {
    if (!myReview) return
    setEditRating(myReview.rating)
    setEditComment(myReview.comment ?? '')
    setReviewError('')
    setEditOpen(true)
  }

  function sendMessage() {
    if (!msg.trim()) return
    send(msg.trim())
    setMsg('')
  }

  if (isLoading) return (
    <div className="p-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="space-y-6">
        <div className="rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-4 w-32" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="h-10" />
            <Skeleton className="h-10" />
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
        <div className="rounded-xl border border-gray-200 shadow-sm p-6 space-y-3">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-8 w-28" />
        </div>
      </div>
      <div className="rounded-xl border border-gray-200 shadow-sm flex flex-col" style={{ minHeight: '500px' }}>
        <div className="px-4 py-3 border-b border-gray-200">
          <Skeleton className="h-5 w-28" />
        </div>
        <div className="flex-1 p-4 space-y-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className={`flex ${i % 2 === 0 ? 'justify-start' : 'justify-end'}`}>
              <Skeleton className={`h-10 rounded-2xl ${i % 2 === 0 ? 'w-48' : 'w-36'}`} />
            </div>
          ))}
        </div>
        <div className="p-3 border-t border-gray-200 flex gap-2">
          <Skeleton className="h-9 flex-1" />
          <Skeleton className="h-9 w-9" />
        </div>
      </div>
    </div>
  )
  if (!booking) return <div className="text-center py-20 text-gray-500">Booking not found</div>

  const status = booking.status as BookingStatus

  return (
    <div className="p-8 space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Booking Details</h1>
        <p className="text-sm text-gray-500 mt-1">View and manage this booking, chat with the other party, and leave a review.</p>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        title="Cancel this booking?"
        description="This action cannot be undone. A refund will be issued automatically if you are within the cancellation window."
        confirmLabel="Yes, cancel"
        cancelLabel="Keep booking"
        loading={cancelMutation.isPending}
        onConfirm={() => cancelMutation.mutate()}
        onCancel={() => setConfirmCancel(false)}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Booking Info */}
      <div className="space-y-6">
        <Card className="rounded-xl border border-gray-200 shadow-sm">
          <CardHeader><CardTitle>Summary</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {property && <div><p className="font-semibold text-lg">{property.name}</p><p className="text-sm text-gray-500">{property.city}</p></div>}
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div><p className="text-gray-500">Check-in</p><p className="font-medium">{formatDate(booking.check_in)}</p></div>
              <div><p className="text-gray-500">Check-out</p><p className="font-medium">{formatDate(booking.check_out)}</p></div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 text-sm">Status</span>
              <Badge variant={STATUS_VARIANT[status]}>{status}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 text-sm">Total</span>
              <span className="font-semibold">{formatCurrency(booking.total_amount)}</span>
            </div>
          </CardContent>
        </Card>

        {status === 'PENDING' && (
          <Card className="rounded-xl border border-gray-200 shadow-sm">
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <Spinner className="h-4 w-4" />
                <span className="text-sm font-medium">Awaiting payment confirmation...</span>
              </div>
              {paymentData && <Alert variant="success">Payment confirmed! ✓</Alert>}
              <Button variant="destructive" size="sm" onClick={() => setConfirmCancel(true)} disabled={cancelMutation.isPending}>
                Cancel booking
              </Button>
            </CardContent>
          </Card>
        )}

        {status === 'CONFIRMED' && (
          <Card className="rounded-xl border border-gray-200 shadow-sm">
            <CardContent className="pt-4 space-y-3">
              <p className="text-sm text-gray-500">Need to cancel? A refund is issued automatically if you cancel far enough before check-in.</p>
              <Button variant="destructive" size="sm" onClick={() => setConfirmCancel(true)} disabled={cancelMutation.isPending}>
                Cancel booking
              </Button>
            </CardContent>
          </Card>
        )}

        {/* Review Panel — guests only */}
        {isGuest && (
          <Card className="rounded-xl border border-gray-200 shadow-sm">
            <CardHeader><CardTitle>Your Review</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {reviewError && <Alert variant="destructive">{reviewError}</Alert>}

              {myReview ? (
                /* Existing review — display + edit/delete */
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <StarRating value={myReview.rating} readonly />
                    <span className="text-sm text-gray-500">{formatDate(myReview.created_at)}</span>
                  </div>
                  {myReview.comment && <p className="text-sm text-gray-700">{myReview.comment}</p>}
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={openEdit}>Edit</Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={deleteReviewMutation.isPending}
                      onClick={() => setConfirmDeleteReview(true)}
                    >
                      Delete
                    </Button>
                  </div>

                  <ConfirmDialog
                    open={confirmDeleteReview}
                    title="Delete your review?"
                    description="This will permanently remove your review for this stay."
                    confirmLabel="Delete"
                    loading={deleteReviewMutation.isPending}
                    onConfirm={() => deleteReviewMutation.mutate(myReview.id)}
                    onCancel={() => setConfirmDeleteReview(false)}
                  />

                  {/* Edit Modal */}
                  <Modal open={editOpen} onClose={() => setEditOpen(false)} title="Edit Review">
                    <div className="space-y-4">
                      <div>
                        <p className="text-sm font-medium mb-1">Rating</p>
                        <StarRating value={editRating} onChange={setEditRating} />
                      </div>
                      <div>
                        <p className="text-sm font-medium mb-1">Comment</p>
                        <Textarea
                          value={editComment}
                          onChange={e => setEditComment(e.target.value)}
                          placeholder="Share your experience..."
                          rows={4}
                        />
                      </div>
                      {reviewError && <Alert variant="destructive">{reviewError}</Alert>}
                      <div className="flex justify-end gap-2">
                        <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
                        <Button
                          disabled={editReviewMutation.isPending}
                          onClick={() => editReviewMutation.mutate({ reviewId: myReview.id, rating: editRating, comment: editComment || undefined })}
                        >
                          {editReviewMutation.isPending ? <Spinner className="h-4 w-4" /> : 'Save'}
                        </Button>
                      </div>
                    </div>
                  </Modal>
                </div>
              ) : status === 'CONFIRMED' ? (
                /* No review yet, booking confirmed — show write form */
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium mb-1">Rating</p>
                    <StarRating value={writeRating} onChange={setWriteRating} />
                  </div>
                  <div>
                    <p className="text-sm font-medium mb-1">Comment <span className="text-gray-400 font-normal">(optional)</span></p>
                    <Textarea
                      value={writeComment}
                      onChange={e => setWriteComment(e.target.value)}
                      placeholder="Share your experience..."
                      rows={4}
                    />
                  </div>
                  <Button
                    disabled={createReviewMutation.isPending}
                    onClick={() => createReviewMutation.mutate({ rating: writeRating, comment: writeComment || undefined })}
                  >
                    {createReviewMutation.isPending ? <Spinner className="h-4 w-4" /> : 'Submit Review'}
                  </Button>
                </div>
              ) : (
                /* Not confirmed, no review */
                <p className="text-sm text-gray-400">You can review this stay once it&apos;s confirmed/completed.</p>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: Chat */}
      <div className="flex flex-col border border-gray-200 rounded-xl shadow-sm bg-white overflow-hidden" style={{ minHeight: '500px' }}>
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-semibold">Booking Chat</h2>
          <div className="flex items-center gap-1 text-xs">
            {connected ? <><Wifi size={12} className="text-green-500" /><span className="text-green-500">Connected</span></> : <><WifiOff size={12} className="text-red-400" /><span className="text-red-400">Offline</span></>}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {wsError && <Alert variant="destructive">{wsError}</Alert>}
          {allMessages.map((m, i) => {
            if (m.message_type === 'SYSTEM_NOTIFICATION') return (
              <p key={m.id ?? i} className="text-center text-xs text-gray-400 italic">{m.content}</p>
            )
            const isMe = m.sender_id === user?.id
            return (
              <div key={m.id ?? i} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-xs px-3 py-2 text-sm ${isMe ? 'bg-red-600 text-white rounded-2xl rounded-br-sm' : 'bg-gray-100 text-gray-900 rounded-2xl rounded-bl-sm'}`}>
                  {!isMe && <p className="text-xs opacity-60 mb-1">{m.sender_id?.slice(0, 8) ?? 'System'}</p>}
                  <p>{m.content}</p>
                  <p className={`text-xs mt-1 ${isMe ? 'text-red-200' : 'text-gray-400'}`}>
                    {new Date(m.created_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            )
          })}
          <div ref={messagesEndRef} />
        </div>
        <div className="p-3 border-t border-gray-200 flex gap-2">
          <Input
            value={msg}
            onChange={e => setMsg(e.target.value)}
            placeholder="Type a message..."
            onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage()}
            disabled={!connected}
          />
          <Button size="icon" onClick={sendMessage} disabled={!connected || !msg.trim()}>
            <Send size={16} />
          </Button>
        </div>
      </div>
      </div>{/* end grid */}
    </div>
  )
}
