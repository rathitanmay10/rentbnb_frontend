import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { useAuth } from '@/hooks/useAuth'
import { useBookingChat, type ChatMessage } from '@/hooks/useBookingChat'
import { formatCurrency, formatDate } from '@/lib/utils'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Send, Wifi, WifiOff } from 'lucide-react'

type BookingStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'CANCELLED'
const STATUS_VARIANT: Record<BookingStatus, 'warning' | 'success' | 'destructive' | 'default'> = {
  PENDING: 'warning', CONFIRMED: 'success', FAILED: 'destructive', CANCELLED: 'default',
}

export default function BookingDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const qc = useQueryClient()
  const [msg, setMsg] = useState('')
  const [allMessages, setAllMessages] = useState<ChatMessage[]>([])
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const { data: booking, isLoading } = useQuery({
    queryKey: ['booking', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/bookings/{booking_id}', { params: { path: { booking_id: id! } } })
      return res.data
    },
    enabled: !!id,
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
      setAllMessages(raw)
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
    mutationFn: () => apiClient.POST('/api/v1/bookings/{booking_id}/cancel', { params: { path: { booking_id: id! } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['booking', id] }),
  })

  function sendMessage() {
    if (!msg.trim()) return
    send(msg.trim())
    setMsg('')
  }

  if (isLoading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>
  if (!booking) return <div className="text-center py-20 text-gray-500">Booking not found</div>

  const status = booking.status as BookingStatus
  const property = (booking as { property?: { title?: string; city?: string } }).property

  return (
    <div className="p-8 grid grid-cols-1 lg:grid-cols-2 gap-6 h-full">
      {/* Left: Booking Info */}
      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Booking Details</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {property && <div><p className="font-semibold text-lg">{property.title}</p><p className="text-sm text-gray-500">{property.city}</p></div>}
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
          <Card>
            <CardContent className="pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <Spinner className="h-4 w-4" />
                <span className="text-sm font-medium">Awaiting payment confirmation...</span>
              </div>
              {paymentData && <Alert variant="success">Payment confirmed! ✓</Alert>}
              <Button variant="destructive" size="sm" onClick={() => { if (confirm('Cancel this booking?')) cancelMutation.mutate() }} disabled={cancelMutation.isPending}>
                Cancel booking
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right: Chat */}
      <div className="flex flex-col border border-gray-200 rounded-lg bg-white overflow-hidden" style={{ minHeight: '500px' }}>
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
                <div className={`max-w-xs rounded-lg px-3 py-2 text-sm ${isMe ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-900'}`}>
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
    </div>
  )
}
