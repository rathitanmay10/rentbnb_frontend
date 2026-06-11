import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { useAuth } from '@/hooks/useAuth'
import { openRazorpayCheckout } from '@/lib/razorpay'
import { formatCurrency, nightsBetween, apiBase } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { formatDate } from '@/lib/utils'
import { MapPin, Star, Users, Wifi } from 'lucide-react'

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAuthenticated, isGuest, user } = useAuth()
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [availability, setAvailability] = useState<boolean | null>(null)
  const [checkingAvail, setCheckingAvail] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [bookingLoading, setBookingLoading] = useState(false)
  const today = new Date().toISOString().split('T')[0]

  const { data: reviewsData } = useQuery({
    queryKey: ['property-reviews', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/{property_id}/reviews', {
        params: { path: { property_id: id! }, query: { skip: 0, limit: 50 } },
      })
      return res.data as { total: number; skip: number; limit: number; data: Array<{ rating: number; comment: string | null; id: string; guest_id: string; booking_id: string; created_at: string; updated_at: string }> } | undefined
    },
    enabled: !!id,
  })

  const { data: property, isLoading } = useQuery({
    queryKey: ['property', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/{property_id}', { params: { path: { property_id: id! } } })
      return res.data
    },
    enabled: !!id,
  })

  async function checkAvailability() {
    if (!checkIn || !checkOut) return
    setCheckingAvail(true)
    const res = await apiClient.GET('/api/v1/properties/{property_id}/check_availability', {
      params: { path: { property_id: id! }, query: { check_in: checkIn, check_out: checkOut } },
    })
    setAvailability((res.data as { available: boolean } | undefined)?.available ?? false)
    setCheckingAvail(false)
  }

  async function handleBook() {
    if (!checkIn || !checkOut) return
    setBookingError(''); setBookingLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/bookings/', { body: { property_id: id!, check_in: checkIn, check_out: checkOut } })
      if (res.error) { setBookingError((res.error as { error: string }).error); return }
      const booking = res.data!
      // Popup checkout. Backend reconciles the payment async; the booking detail page polls
      // booking status until it flips to CONFIRMED. Route there on both success and dismiss
      // (PENDING booking is already created; the poller resolves the final state).
      openRazorpayCheckout({
        keyId: booking.razorpay_key_id,
        orderId: booking.razorpay_order_id,
        amountDecimal: booking.total_amount,
        description: property?.name,
        userEmail: user?.email,
        onSuccess: () => navigate(`/bookings/${booking.booking_id}`),
        onDismiss: () => navigate(`/bookings/${booking.booking_id}`),
      })
    } catch { setBookingError('Booking failed') } finally { setBookingLoading(false) }
  }

  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0
  const total = nights > 0 && property ? parseFloat(property.price_per_night) * nights : 0

  if (isLoading) return <div className="flex justify-center py-20"><Spinner className="h-8 w-8" /></div>
  if (!property) return <div className="text-center py-20 text-gray-500">Property not found</div>

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Images */}
      <div className="grid grid-cols-3 gap-2 h-64 mb-6 rounded-lg overflow-hidden">
        {property.images?.slice(0, 3).map((img, i) => (
          <img key={img.id} src={`${apiBase()}${img.url}`} alt="" className={`w-full h-full object-cover ${i === 0 ? 'col-span-2' : ''}`} />
        ))}
        {(!property.images || property.images.length === 0) && (
          <div className="col-span-3 bg-gray-100 flex items-center justify-center text-gray-300 text-6xl">🏠</div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Details */}
        <div className="lg:col-span-2 space-y-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-2xl font-bold text-gray-900">{property.name}</h1>
              <Badge variant="info">{property.category}</Badge>
            </div>
            <div className="flex items-center gap-4 mt-2 text-sm text-gray-500">
              <span className="flex items-center gap-1"><MapPin size={14} />{property.city}</span>
              <span className="flex items-center gap-1"><Users size={14} />{property.max_guests} guests max</span>
              <span className="flex items-center gap-1"><Star size={14} className="text-yellow-500 fill-yellow-500" />{property.rating ? parseFloat(property.rating).toFixed(1) : '—'} ({property.review_count} reviews)</span>
            </div>
          </div>
          <p className="text-gray-600 leading-relaxed">{property.description}</p>
          {property.amenities && property.amenities.length > 0 && (
            <div>
              <h3 className="font-semibold mb-3">Amenities</h3>
              <div className="flex flex-wrap gap-2">
                {property.amenities.map(a => (
                  <span key={a.id} className="flex items-center gap-1 px-3 py-1 bg-gray-100 rounded-full text-sm"><Wifi size={12} />{a.name}</span>
                ))}
              </div>
            </div>
          )}
          {/* Reviews */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <h3 className="font-semibold text-lg">Reviews</h3>
              {reviewsData && reviewsData.total > 0 && (
                <>
                  <span className="text-sm text-gray-500">({reviewsData.total})</span>
                  <span className="flex items-center gap-1 text-sm font-medium">
                    <Star size={14} className="text-yellow-500 fill-yellow-500" />
                    {(reviewsData.data.reduce((sum, r) => sum + r.rating, 0) / reviewsData.data.length).toFixed(1)}
                  </span>
                </>
              )}
            </div>
            {!reviewsData || reviewsData.total === 0 ? (
              <p className="text-sm text-gray-400">No reviews yet.</p>
            ) : (
              <div className="space-y-4">
                {reviewsData.data.map(review => (
                  <div key={review.id} className="border border-gray-100 rounded-lg p-4 bg-gray-50">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={14} className={i < review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300'} />
                        ))}
                      </div>
                      <span className="text-xs text-gray-400">{formatDate(review.created_at)}</span>
                    </div>
                    {review.comment && <p className="text-sm text-gray-700 mb-2">{review.comment}</p>}
                    <p className="text-xs text-gray-400">Guest {review.guest_id.slice(0, 8)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Booking panel */}
        <div>
          <div className="sticky top-4 border border-gray-200 rounded-lg p-5 bg-white shadow-sm space-y-4">
            <p className="text-2xl font-bold">{formatCurrency(property.price_per_night)}<span className="text-base font-normal text-gray-500">/night</span></p>
            <div className="space-y-2">
              <div>
                <label className="text-xs text-gray-500 font-medium">CHECK-IN</label>
                <input type="date" min={today} value={checkIn} onChange={e => { setCheckIn(e.target.value); setAvailability(null) }} className="block w-full mt-1 rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
              <div>
                <label className="text-xs text-gray-500 font-medium">CHECK-OUT</label>
                <input type="date" min={checkIn || today} value={checkOut} onChange={e => { setCheckOut(e.target.value); setAvailability(null) }} className="block w-full mt-1 rounded border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500" />
              </div>
            </div>
            <Button variant="outline" size="sm" className="w-full" onClick={checkAvailability} disabled={!checkIn || !checkOut || checkingAvail}>
              {checkingAvail ? <Spinner className="mx-auto" /> : 'Check availability'}
            </Button>
            {availability === true && <Alert variant="success">Available for these dates ✓</Alert>}
            {availability === false && <Alert variant="destructive">Not available for these dates</Alert>}
            {nights > 0 && (
              <div className="text-sm space-y-1 border-t pt-3">
                <div className="flex justify-between"><span>{nights} nights</span><span>{formatCurrency(total)}</span></div>
                <div className="flex justify-between font-semibold"><span>Total</span><span>{formatCurrency(total)}</span></div>
              </div>
            )}
            {bookingError && <Alert variant="destructive">{bookingError}</Alert>}
            {isAuthenticated && isGuest ? (
              <Button className="w-full" onClick={handleBook} disabled={!checkIn || !checkOut || bookingLoading}>
                {bookingLoading ? <Spinner className="mx-auto" /> : 'Book now'}
              </Button>
            ) : !isAuthenticated ? (
              <Button className="w-full" onClick={() => navigate('/login')}>Login to book</Button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
