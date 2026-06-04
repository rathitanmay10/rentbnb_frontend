import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/api/client'
import { formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Plus, Trash2, ToggleLeft, ToggleRight } from 'lucide-react'

export default function TenantsPage() {
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/tenants/', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const createMutation = useMutation({
    mutationFn: (n: string) => apiClient.POST('/api/v1/tenants/', { body: { name: n } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); setShowModal(false); setName('') },
  })

  const toggleMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.PATCH('/api/v1/tenants/{tenant_id}', { params: { path: { tenant_id: id } }, body: { status: status as 'ACTIVE' | 'INACTIVE' } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tenants'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.DELETE('/api/v1/tenants/{tenant_id}', { params: { path: { tenant_id: id } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tenants'] }),
  })

  const tenants = data?.data ?? []

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Tenants</h1>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-2" />New Tenant</Button>
      </div>
      {isLoading ? <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div> : (
        <div className="bg-white rounded-lg border border-gray-200">
          <Table>
            <TableHeader><TableRow><TableHead>Name</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
            <TableBody>
              {tenants.map(t => (
                <TableRow key={t.id}>
                  <TableCell className="font-medium">{t.name}</TableCell>
                  <TableCell><Badge variant={t.status === 'ACTIVE' ? 'success' : 'default'}>{t.status}</Badge></TableCell>
                  <TableCell>{formatDate(t.created_at)}</TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" title={t.status === 'ACTIVE' ? 'Deactivate' : 'Activate'}
                        onClick={() => toggleMutation.mutate({ id: t.id, status: t.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE' })}>
                        {t.status === 'ACTIVE' ? <ToggleRight size={18} className="text-green-500" /> : <ToggleLeft size={18} className="text-gray-400" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-500"
                        onClick={() => { if (confirm(`Delete tenant "${t.name}"? This is irreversible.`)) deleteMutation.mutate(t.id) }}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {tenants.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-gray-400 py-8">No tenants</TableCell></TableRow>}
            </TableBody>
          </Table>
        </div>
      )}
      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Tenant">
        <div className="space-y-3">
          <div><Label>Name *</Label><Input value={name} onChange={e => setName(e.target.value)} placeholder="Acme Properties" autoFocus /></div>
          <Button className="w-full" onClick={() => name && createMutation.mutate(name)} disabled={!name || createMutation.isPending}>
            {createMutation.isPending ? <Spinner className="mx-auto" /> : 'Create Tenant'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
