import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient, unwrap } from '@/api/client'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Pencil, Trash2, Check, X, Star } from 'lucide-react'

export default function AdminAmenitiesPage() {
  const [newName, setNewName] = useState('')
  const [editId, setEditId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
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
    mutationFn: async (name: string) => unwrap(await apiClient.POST('/api/v1/amenities/', { body: { name } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['amenities'] }); setNewName('') },
    onError: (e: Error) => console.error(e.message),
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string; name: string }) => unwrap(await apiClient.PUT('/api/v1/amenities/{id}', { params: { path: { id } }, body: { name } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['amenities'] }); setEditId(null) },
    onError: (e: Error) => console.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await apiClient.DELETE('/api/v1/amenities/{id}', { params: { path: { id } } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['amenities'] }); setConfirmDeleteId(null) },
    onError: (e: Error) => console.error(e.message),
  })

  const amenities = (data as { data?: { id: string; name: string }[] } | undefined)?.data ?? []

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Amenities</h1>
        <p className="text-sm text-gray-500 mt-0.5">Manage the amenities available for properties</p>
      </div>

      {isSuperAdmin && (
        <div className="flex gap-3 mb-6">
          <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New amenity name" className="max-w-xs" />
          <Button onClick={() => newName && createMutation.mutate(newName)} disabled={!newName || createMutation.isPending}>
            {createMutation.isPending ? <Spinner /> : 'Add'}
          </Button>
        </div>
      )}

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm max-w-lg">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Name</TableHead>
              {isSuperAdmin && <TableHead className="uppercase text-xs tracking-wide text-gray-500">Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-32" /></TableCell>
                  {isSuperAdmin && <TableCell><Skeleton className="h-8 w-16 rounded-md" /></TableCell>}
                </TableRow>
              ))
            ) : amenities.length === 0 ? (
              <TableRow>
                <TableCell colSpan={isSuperAdmin ? 2 : 1} className="p-0">
                  <EmptyState
                    icon={Star}
                    title="No amenities yet"
                    description="Add your first amenity using the form above."
                  />
                </TableCell>
              </TableRow>
            ) : (
              amenities.map(a => (
                <TableRow key={a.id} className="hover:bg-gray-50 transition-colors">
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
                            <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setConfirmDeleteId(a.id)}><Trash2 size={14} /></Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title="Delete amenity?"
        description="This amenity will be removed. Properties using it may be affected."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => confirmDeleteId && deleteMutation.mutate(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  )
}
