import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { apiBase } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select } from '@/components/ui/select'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Trash2 } from 'lucide-react'

const schema = z.object({
  name: z.string().min(1, 'Required'),
  description: z.string().optional(),
  address: z.string().min(1, 'Required'),
  city: z.string().min(1, 'Required'),
  state: z.string().min(1, 'Required'),
  country: z.string().min(1, 'Required'),
  latitude: z.coerce.number(),
  longitude: z.coerce.number(),
  category: z.enum(['APARTMENT', 'VILLA', 'HOTEL_ROOM', 'DORM']),
  bedrooms: z.coerce.number().min(1),
  price_per_night: z.coerce.number().min(1, 'Must be > 0'),
  max_guests: z.coerce.number().min(1, 'Must be > 0'),
})
type FormData = z.infer<typeof schema>

export default function PropertyFormPage() {
  const { id } = useParams<{ id: string }>()
  const isEdit = !!id
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [error, setError] = useState('')
  const [amenityIds, setAmenityIds] = useState<string[]>([])
  const [uploadLoading, setUploadLoading] = useState(false)
  const [confirmImageId, setConfirmImageId] = useState<string | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)

  const { data: existingProperty } = useQuery({
    queryKey: ['property', id],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/{property_id}', {
        params: { path: { property_id: id! } },
      })
      return res.data
    },
    enabled: isEdit,
  })

  const { data: amenitiesData } = useQuery({
    queryKey: ['amenities'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/amenities/')
      return res.data
    },
  })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { country: 'India', latitude: 0, longitude: 0, bedrooms: 1, category: 'APARTMENT', max_guests: 2, price_per_night: 1000 },
  })

  useEffect(() => {
    if (existingProperty) {
      reset({
        name: existingProperty.name,
        description: existingProperty.description ?? '',
        address: existingProperty.address,
        city: existingProperty.city,
        state: existingProperty.state,
        country: existingProperty.country,
        latitude: parseFloat(existingProperty.latitude),
        longitude: parseFloat(existingProperty.longitude),
        category: existingProperty.category,
        bedrooms: existingProperty.bedrooms,
        price_per_night: parseFloat(existingProperty.price_per_night),
        max_guests: existingProperty.max_guests,
      })
      setAmenityIds(existingProperty.amenities?.map(a => a.id) ?? [])
    }
  }, [existingProperty, reset])

  async function onSubmit(data: FormData) {
    setError('')
    try {
      const body = { ...data, is_active: true, amenities: amenityIds }
      if (isEdit) {
        const res = await apiClient.PATCH('/api/v1/properties/{property_id}', {
          params: { path: { property_id: id! } },
          body,
        })
        if (res.error) { setError((res.error as { error: string }).error); return }
        qc.invalidateQueries({ queryKey: ['property', id] })
      } else {
        const res = await apiClient.POST('/api/v1/properties/', { body })
        if (res.error) { setError((res.error as { error: string }).error); return }
      }
      qc.invalidateQueries({ queryKey: ['admin-properties'] })
      navigate('/admin/properties')
    } catch { setError('Save failed') }
  }

  async function uploadImage(e: React.ChangeEvent<HTMLInputElement>) {
    if (!id || !e.target.files?.[0]) return
    setUploadLoading(true)
    setError('')
    const formData = new FormData()
    formData.append('file', e.target.files[0])
    try {
      // openapi-fetch's defaultBodySerializer passes FormData through untouched;
      // the generated Body type models multipart as { file: string }, hence the cast.
      const res = await apiClient.POST('/api/v1/properties/{property_id}/images', {
        params: { path: { property_id: id } },
        body: formData as unknown as { file: string },
      })
      if (res.error) { setError((res.error as { error?: string }).error ?? 'Upload failed'); return }
      qc.invalidateQueries({ queryKey: ['property', id] })
    } catch {
      setError('Upload failed')
    } finally {
      setUploadLoading(false)
      e.target.value = ''
    }
  }

  async function deleteImage(imageId: string) {
    if (!id) return
    setDeleteLoading(true)
    try {
      await apiClient.DELETE('/api/v1/properties/{property_id}/images/{image_id}', {
        params: { path: { property_id: id, image_id: imageId } },
      })
      qc.invalidateQueries({ queryKey: ['property', id] })
    } finally {
      setDeleteLoading(false)
      setConfirmImageId(null)
    }
  }

  const amenities = (amenitiesData as { data?: { id: string; name: string }[] } | undefined)?.data ?? []

  return (
    <div className="p-8 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{isEdit ? 'Edit Property' : 'New Property'}</h1>
        <p className="text-sm text-gray-500 mt-1">{isEdit ? 'Update listing details, pricing, and images.' : 'Fill in the details below to create a new listing.'}</p>
      </div>

      {error && <Alert variant="destructive">{error}</Alert>}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Basics */}
        <section className="rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Basics</h2>
          <div>
            <Label>Name *</Label>
            <Input {...register('name')} />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name.message}</p>}
          </div>
          <div>
            <Label>Description</Label>
            <Textarea {...register('description')} rows={3} />
          </div>
          <div>
            <Label>Address *</Label>
            <Input {...register('address')} placeholder="123 Main St" />
            {errors.address && <p className="text-xs text-red-600 mt-1">{errors.address.message}</p>}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label>City *</Label>
              <Input {...register('city')} />
              {errors.city && <p className="text-xs text-red-600 mt-1">{errors.city.message}</p>}
            </div>
            <div>
              <Label>State *</Label>
              <Input {...register('state')} />
              {errors.state && <p className="text-xs text-red-600 mt-1">{errors.state.message}</p>}
            </div>
            <div>
              <Label>Country *</Label>
              <Input {...register('country')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Latitude</Label>
              <Input type="number" step="any" {...register('latitude')} />
            </div>
            <div>
              <Label>Longitude</Label>
              <Input type="number" step="any" {...register('longitude')} />
            </div>
          </div>
        </section>

        {/* Pricing & capacity */}
        <section className="rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Pricing &amp; Capacity</h2>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Category *</Label>
              <Select {...register('category')}>
                <option value="APARTMENT">Apartment</option>
                <option value="VILLA">Villa</option>
                <option value="HOTEL_ROOM">Hotel Room</option>
                <option value="DORM">Dorm</option>
              </Select>
            </div>
            <div>
              <Label>Bedrooms *</Label>
              <Input type="number" {...register('bedrooms')} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Price per night (₹) *</Label>
              <Input type="number" step="0.01" {...register('price_per_night')} />
              {errors.price_per_night && <p className="text-xs text-red-600 mt-1">{errors.price_per_night.message}</p>}
            </div>
            <div>
              <Label>Max guests *</Label>
              <Input type="number" {...register('max_guests')} />
              {errors.max_guests && <p className="text-xs text-red-600 mt-1">{errors.max_guests.message}</p>}
            </div>
          </div>
        </section>

        {/* Amenities */}
        {amenities.length > 0 && (
          <section className="rounded-xl border border-gray-200 shadow-sm p-6 space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Amenities</h2>
            <div className="flex flex-wrap gap-3">
              {amenities.map(a => (
                <label key={a.id} className="flex items-center gap-2 cursor-pointer text-sm">
                  <input
                    type="checkbox"
                    checked={amenityIds.includes(a.id)}
                    onChange={e =>
                      setAmenityIds(prev =>
                        e.target.checked ? [...prev, a.id] : prev.filter(x => x !== a.id)
                      )
                    }
                  />
                  {a.name}
                </label>
              ))}
            </div>
          </section>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? <Spinner className="mx-auto" /> : isEdit ? 'Save changes' : 'Create property'}
          </Button>
          <Button type="button" variant="outline" onClick={() => navigate('/admin/properties')}>Cancel</Button>
        </div>
      </form>

      {/* Images — edit mode only */}
      {isEdit && existingProperty && (
        <section className="rounded-xl border border-gray-200 shadow-sm p-6 space-y-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-gray-500">Images</h2>
          {(existingProperty.images?.length ?? 0) > 0 ? (
            <div className="flex flex-wrap gap-3">
              {existingProperty.images?.map(img => (
                <div key={img.id} className="relative group">
                  <img
                    src={`${apiBase()}${img.url}`}
                    alt=""
                    className="w-28 h-28 object-cover rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => setConfirmImageId(img.id)}
                    className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Trash2 size={18} className="text-white" />
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-400">No images uploaded yet.</p>
          )}
          <div className="flex items-center gap-3">
            <input type="file" accept="image/jpeg,image/png" onChange={uploadImage} className="text-sm" />
            {uploadLoading && <Spinner />}
          </div>
        </section>
      )}

      <ConfirmDialog
        open={confirmImageId !== null}
        title="Delete image"
        description="This image will be permanently removed from the listing."
        confirmLabel="Delete"
        loading={deleteLoading}
        onConfirm={() => { if (confirmImageId) deleteImage(confirmImageId) }}
        onCancel={() => setConfirmImageId(null)}
      />
    </div>
  )
}
