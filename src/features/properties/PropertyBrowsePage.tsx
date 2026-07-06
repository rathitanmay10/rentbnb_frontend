import { useSearchParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatCurrency, apiBase } from '@/lib/utils'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Alert } from '@/components/ui/alert'
import { Home, MapPin, Star, Users } from 'lucide-react'

const LIMIT = 12

export default function PropertyBrowsePage() {
  const [params, setParams] = useSearchParams()
  const skip = parseInt(params.get('skip') ?? '0')
  const category = params.get('category') ?? ''
  const city = params.get('city') ?? ''
  const minPrice = params.get('min_price') ?? ''
  const maxPrice = params.get('max_price') ?? ''
  const guests = params.get('guests') ?? ''

  function setParam(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    next.delete('skip')
    setParams(next)
  }

  const { data, isLoading, isError } = useQuery({
    queryKey: ['properties', { skip, category, city, minPrice, maxPrice, guests }],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/', {
        params: {
          query: {
            skip,
            limit: LIMIT,
            ...(category && { category: category as 'APARTMENT' | 'VILLA' | 'HOTEL_ROOM' | 'DORM' }),
            ...(city && { city }),
            ...(minPrice && { min_price: minPrice }),
            ...(maxPrice && { max_price: maxPrice }),
            ...(guests && { guests: parseInt(guests) }),
          },
        },
      })
      if (res.error) throw new Error('Failed to load properties')
      return res.data
    },
  })

  const total = data?.total ?? 0
  const properties = data?.data ?? []
  const page = Math.floor(skip / LIMIT) + 1
  const totalPages = Math.ceil(total / LIMIT)

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-gray-900">Find your perfect stay</h1>
        <p className="text-sm text-gray-500 mt-1">Browse and filter thousands of properties worldwide.</p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 p-6 bg-white rounded-xl border border-gray-200 shadow-sm">
        <Select value={category} onChange={e => setParam('category', e.target.value)} className="w-40">
          <option value="">All categories</option>
          <option value="APARTMENT">Apartment</option>
          <option value="VILLA">Villa</option>
          <option value="HOTEL_ROOM">Hotel Room</option>
          <option value="DORM">Dorm</option>
        </Select>
        <Input value={city} onChange={e => setParam('city', e.target.value)} placeholder="City" className="w-36" />
        <Input type="number" value={minPrice} onChange={e => setParam('min_price', e.target.value)} placeholder="Min price" className="w-32" />
        <Input type="number" value={maxPrice} onChange={e => setParam('max_price', e.target.value)} placeholder="Max price" className="w-32" />
        <Input type="number" value={guests} onChange={e => setParam('guests', e.target.value)} placeholder="Guests" className="w-28" />
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
              <Skeleton className="h-48 w-full rounded-none" />
              <div className="p-6 space-y-3">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-3 w-1/2" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!isLoading && isError && (
        <Alert variant="destructive">Failed to load properties.</Alert>
      )}

      {!isLoading && !isError && properties.length === 0 && (
        <EmptyState
          icon={Home}
          title="No properties found"
          description="Try adjusting your filters to find available stays."
        />
      )}

      {!isLoading && !isError && properties.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {properties.map(p => (
            <Link key={p.id} to={`/properties/${p.id}`} className="group">
              <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden hover:shadow-md hover:border-gray-300 transition-all">
                <div className="h-48 bg-gray-100 overflow-hidden">
                  {p.images?.[0] ? (
                    <img src={`${apiBase()}${p.images[0].url}`} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Home size={40} className="text-gray-300" />
                    </div>
                  )}
                </div>
                <div className="p-6">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h3 className="font-semibold text-gray-900 truncate">{p.name}</h3>
                    <Badge variant="info" className="shrink-0 text-xs">{p.category}</Badge>
                  </div>
                  <div className="flex items-center gap-1 text-sm text-gray-500 mb-3">
                    <MapPin size={12} />{p.city}
                  </div>
                  <div className="flex items-center justify-between text-sm mb-3">
                    <div className="flex items-center gap-1 text-gray-500"><Users size={12} />{p.max_guests} guests</div>
                    <div className="flex items-center gap-1">
                      <Star size={12} className="text-yellow-500 fill-yellow-500" />
                      <span className="font-medium">{p.rating ? parseFloat(p.rating).toFixed(1) : '—'}</span>
                      <span className="text-gray-400">({p.review_count})</span>
                    </div>
                  </div>
                  <p className="text-lg font-bold text-gray-900">{formatCurrency(p.price_per_night)}<span className="text-xs font-normal text-gray-500 ml-0.5">/night</span></p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pt-2">
          <Button variant="outline" size="sm" disabled={skip === 0} onClick={() => { const next = new URLSearchParams(params); next.set('skip', String(Math.max(0, skip - LIMIT))); setParams(next) }}>Previous</Button>
          <span className="text-sm text-gray-500">Page {page} of {totalPages}</span>
          <Button variant="outline" size="sm" disabled={skip + LIMIT >= total} onClick={() => { const next = new URLSearchParams(params); next.set('skip', String(skip + LIMIT)); setParams(next) }}>Next</Button>
        </div>
      )}
    </div>
  )
}
