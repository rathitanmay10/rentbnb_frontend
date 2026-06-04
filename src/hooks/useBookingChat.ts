import { useEffect, useRef, useState, useCallback } from 'react'
import { useAuthStore } from '@/store/auth'
import { apiBase } from '@/lib/utils'

export interface ChatMessage {
  id: string
  content: string
  sender_id: string | null
  created_at: string
  message_type: 'USER_MESSAGE' | 'SYSTEM_NOTIFICATION'
}

export function useBookingChat(bookingId: string) {
  const access = useAuthStore((s) => s.access)
  const wsRef = useRef<WebSocket | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [connected, setConnected] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const baseWs = apiBase().replace(/^http/, 'ws')

  useEffect(() => {
    if (!access || !bookingId) return
    const ws = new WebSocket(`${baseWs}/ws/bookings/${bookingId}?token=${access}`)
    wsRef.current = ws
    ws.onopen = () => { setConnected(true); setError(null) }
    ws.onclose = () => setConnected(false)
    ws.onerror = () => setError('Connection failed')
    ws.onmessage = (e: MessageEvent<string>) => {
      try {
        const data = JSON.parse(e.data) as { error?: string; message?: ChatMessage }
        if (data.error) { setError(data.error); return }
        if (data.message) setMessages((prev) => [...prev, data.message!])
      } catch { /* ignore */ }
    }
    return () => { ws.close() }
  }, [bookingId, access, baseWs])

  const send = useCallback((text: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(text)
    }
  }, [])

  return { messages, setMessages, send, connected, error }
}
