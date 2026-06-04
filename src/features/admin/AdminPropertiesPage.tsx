import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { formatCurrency } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Pencil, Trash2, Plus } from 'lucide-react'

export default function AdminPropertiesPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['admin-properties'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/properties/own', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.DELETE('/api/v1/properties/{property_id}', { params: { path: { property_id: id } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-properties'] }),
  })

  const properties = data?.data ?? []

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Properties</h1>
        <Button onClick={() => navigate('/admin/properties/new')}><Plus size={16} className="mr-2" />Add Property</Button>
      </div>
      {isLoading ? <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div> : (
        <div className="bg-white rounded-lg border border-gray-200">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Title</TableHead>
                <TableHead>City</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price/night</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {properties.map(p => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell>{p.city}</TableCell>
                  <TableCell><Badge variant="info">{p.category}</Badge></TableCell>
                  <TableCell>{formatCurrency(p.price_per_night)}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" onClick={() => navigate(`/admin/properties/${p.id}/edit`)}><Pencil size={14} /></Button>
                      <Button variant="ghost" size="icon" className="text-red-500 hover:text-red-700" onClick={() => { if (confirm('Delete this property?')) deleteMutation.mutate(p.id) }}><Trash2 size={14} /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {properties.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-gray-400 py-8">No properties yet</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
