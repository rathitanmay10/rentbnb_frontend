import { useState } from 'react'
import { format } from 'date-fns'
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
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/utils'
import { MapPin, Star, Users, Wifi } from 'lucide-react'

export default function PropertyDetailPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { isAuthenticated, isGuest, user } = useAuth()
  const [checkIn, setCheckIn] = useState('')
  const [checkOut, setCheckOut] = useState('')
  const [availability, setAvailability] = useState<boolean | null>(null)
  const [availError, setAvailError] = useState('')
  const [checkingAvail, setCheckingAvail] = useState(false)
  const [bookingError, setBookingError] = useState('')
  const [bookingLoading, setBookingLoading] = useState(false)
  const today = format(new Date(), 'yyyy-MM-dd')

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
    setAvailError('')
    setAvailability(null)
    setCheckingAvail(true)
    const res = await apiClient.GET('/api/v1/properties/{property_id}/check_availability', {
      params: { path: { property_id: id! }, query: { check_in: checkIn, check_out: checkOut } },
    })
    if (res.error) setAvailError((res.error as { error?: string }).error ?? 'Could not check availability')
    else setAvailability((res.data as { available: boolean } | undefined)?.available ?? false)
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
  const total = nights > 0 && property ? Math.round(parseFloat(property.price_per_night) * nights * 100) / 100 : 0

  if (isLoading) return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
      {/* Image skeleton */}
      <div className="grid grid-cols-3 gap-3 h-72 rounded-2xl overflow-hidden">
        <Skeleton className="col-span-2 h-full rounded-none" />
        <div className="flex flex-col gap-3 h-full">
          <Skeleton className="flex-1 rounded-none" />
          <Skeleton className="flex-1 rounded-none" />
        </div>
      </div>
      {/* Content skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-4">
          <Skeleton className="h-8 w-2/3" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-4/5" />
          <div className="flex gap-2 pt-2">
            <Skeleton className="h-7 w-20 rounded-full" />
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-16 rounded-full" />
          </div>
        </div>
        <Skeleton className="h-64 rounded-xl" />
      </div>
    </div>
  )
  if (!property) return <div className="text-center py-20 text-gray-500">Property not found</div>

  return (
    <div className="max-w-6xl mx-auto px-6 py-8">
      {/* Images */}
      <div className="grid grid-cols-3 gap-3 h-72 mb-6 rounded-2xl overflow-hidden">
        {property.images?.slice(0, 3).map((img, i) => (
          <img key={img.id} src={`${apiBase()}${img.url}`} alt="" className={`w-full h-full object-cover ${i === 0 ? 'col-span-2' : ''}`} />
        ))}
        {(!property.images || property.images.length === 0) && (
          <div className="col-span-3 bg-gray-100 flex items-center justify-center text-gray-400 text-6xl">🏠</div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Details */}
        <div className="lg:col-span-2 space-y-6">
          <div>
            <div className="flex items-start justify-between gap-4">
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">{property.name}</h1>
              <Badge variant="info">{property.category}</Badge>
            </div>
            <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500">
              <span className="flex items-center gap-1"><MapPin size={14} />{property.city}</span>
              <span className="flex items-center gap-1"><Users size={14} />{property.max_guests} guests max</span>
              <span className="flex items-center gap-1"><Star size={14} className="text-yellow-500 fill-yellow-500" />{property.rating ? parseFloat(property.rating).toFixed(1) : '—'} ({property.review_count} reviews)</span>
            </div>
          </div>
          <p className="text-gray-600 leading-relaxed">{property.description}</p>
          {property.amenities && property.amenities.length > 0 && (
            <div>
              <h3 className="font-semibold text-base mb-3">Amenities</h3>
              <div className="flex flex-wrap gap-2">
                {property.amenities.map(a => (
                  <span key={a.id} className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-100 text-red-700 rounded-full text-sm font-medium">
                    <Wifi size={12} className="text-red-500" />{a.name}
                  </span>
                ))}
              </div>
            </div>
          )}
          {/* Reviews */}
          <div>
            <div className="flex items-center gap-3 mb-4">
              <h3 className="font-semibold text-lg tracking-tight">Reviews</h3>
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
                  <div key={review.id} className="border border-gray-200 rounded-xl p-5 bg-white shadow-sm">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star key={i} size={14} className={i < review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-gray-300 fill-gray-200'} />
                        ))}
                      </div>
                      <span className="text-xs text-gray-400">{formatDate(review.created_at)}</span>
                    </div>
                    {review.comment && <p className="text-sm text-gray-700 leading-relaxed mb-2">{review.comment}</p>}
                    <p className="text-xs text-gray-400">Guest {review.guest_id.slice(0, 8)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Booking panel */}
        <div>
          <div className="sticky top-4 border border-gray-200 rounded-xl p-6 bg-white shadow-md space-y-4">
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
            {availError ? (
              <Alert variant="destructive">{availError}</Alert>
            ) : (
              <>
                {availability === true && <Alert variant="success">Available for these dates ✓</Alert>}
                {availability === false && <Alert variant="destructive">Not available for these dates</Alert>}
              </>
            )}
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
