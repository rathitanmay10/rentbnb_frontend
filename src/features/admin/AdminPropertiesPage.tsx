import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { apiClient, unwrap } from '@/api/client'
import { formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Pencil, Trash2, Plus, Building2 } from 'lucide-react'

export default function AdminPropertiesPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)

  const { data, isLoading } = useQuery({
    queryKey: ['admin-properties'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/own', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await apiClient.DELETE('/api/v1/properties/{property_id}', { params: { path: { property_id: id } } })),
    onSuccess: () => {
      setConfirmDeleteId(null)
      qc.invalidateQueries({ queryKey: ['admin-properties'] })
    },
    onError: (e: Error) => console.error(e.message),
  })

  const properties = data?.data ?? []

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Properties</h1>
        <Button onClick={() => navigate('/admin/properties/new')}><Plus size={16} className="mr-2" />Add Property</Button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50 hover:bg-gray-50">
              <TableHead className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Title</TableHead>
              <TableHead className="text-xs uppercase tracking-wide text-gray-500 font-semibold">City</TableHead>
              <TableHead className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Category</TableHead>
              <TableHead className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Price/night</TableHead>
              <TableHead className="text-xs uppercase tracking-wide text-gray-500 font-semibold">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={`skeleton-${i}`} className="hover:bg-gray-50 transition-colors">
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16" /></TableCell>
                </TableRow>
              ))
            ) : properties.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-8">
                  <EmptyState
                    icon={Building2}
                    title="No properties yet"
                    description="Create your first property to get started"
                    action={<Button onClick={() => navigate('/admin/properties/new')}><Plus size={16} className="mr-2" />Add Property</Button>}
                  />
                </TableCell>
              </TableRow>
            ) : (
              properties.map(p => (
                <TableRow key={p.id} className="hover:bg-gray-50 transition-colors">
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.city}</TableCell>
                  <TableCell><Badge variant="info">{p.category}</Badge></TableCell>
                  <TableCell>{formatCurrency(p.price_per_night)}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => navigate(`/admin/properties/${p.id}/edit`)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700" onClick={() => setConfirmDeleteId(p.id)}><Trash2 size={14} /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete property"
        description="This action cannot be undone. Are you sure?"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        loading={deleteMutation.isPending}
        onConfirm={() => confirmDeleteId && deleteMutation.mutate(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  )
}
