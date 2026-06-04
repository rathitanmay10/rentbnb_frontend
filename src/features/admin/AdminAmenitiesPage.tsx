import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Pencil, Trash2, Check, X } from 'lucide-react'

export default function AdminAmenitiesPage() {
  const [newName, setNewName] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const qc = useQueryClient()
  const { isSuperAdmin } = useAuth()

  const { data, isLoading } = useQuery({
    queryKey: ['amenities'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/amenities/')
      return res.data
    },
  })

  const createMutation = useMutation({
    mutationFn: (name: string) => apiClient.POST('/api/v1/amenities/', { body: { name } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['amenities'] }); setNewName('') },
  })

  const updateMutation = useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) => apiClient.PUT('/api/v1/amenities/{id}', { params: { path: { id } }, body: { name } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['amenities'] }); setEditId(null) },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.DELETE('/api/v1/amenities/{id}', { params: { path: { id } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['amenities'] }),
  })

  const amenities = (data as { data?: { id: string; name: string }[] } | undefined)?.data ?? []

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-6">Amenities</h1>
      {isSuperAdmin && (
        <div className="flex gap-3 mb-6">
          <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New amenity name" className="max-w-xs" />
          <Button onClick={() => newName && createMutation.mutate(newName)} disabled={!newName || createMutation.isPending}>
            {createMutation.isPending ? <Spinner /> : 'Add'}
          </Button>
        </div>
      )}
      {isLoading ? <Spinner className="h-8 w-8" /> : (
        <div className="bg-white rounded-lg border border-gray-200 max-w-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                {isSuperAdmin && <TableHead>Actions</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {amenities.map(a => (
                <TableRow key={a.id}>
                  <TableCell>
                    {editId === a.id ? (
                      <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8 text-sm" autoFocus />
                    ) : a.name}
                  </TableCell>
                  {isSuperAdmin && (
                    <TableCell>
                      <div className="flex gap-1">
                        {editId === a.id ? (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => updateMutation.mutate({ id: a.id, name: editName })}><Check size={14} /></Button>
                            <Button variant="ghost" size="icon" onClick={() => setEditId(null)}><X size={14} /></Button>
                          </>
                        ) : (
                          <>
                            <Button variant="ghost" size="icon" onClick={() => { setEditId(a.id); setEditName(a.name) }}><Pencil size={14} /></Button>
                            <Button variant="ghost" size="icon" className="text-red-500" onClick={() => { if (confirm('Delete?')) deleteMutation.mutate(a.id) }}><Trash2 size={14} /></Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
