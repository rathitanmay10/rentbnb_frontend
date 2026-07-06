import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient, unwrap } from '@/api/client'
import { formatDate } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Plus, Trash2, ToggleLeft, ToggleRight, Building2 } from 'lucide-react'

export default function TenantsPage() {
  const [showModal, setShowModal] = useState(false)
  const [name, setName] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['tenants'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/tenants/', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const createMutation = useMutation({
    mutationFn: async (n: string) => unwrap(await apiClient.POST('/api/v1/tenants/', { body: { name: n } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); setShowModal(false); setName('') },
    onError: (e: Error) => console.error(e.message),
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) =>
      unwrap(await apiClient.PATCH('/api/v1/tenants/{tenant_id}', { params: { path: { tenant_id: id } }, body: { status: status as 'ACTIVE' | 'INACTIVE' } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['tenants'] }),
    onError: (e: Error) => console.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await apiClient.DELETE('/api/v1/tenants/{tenant_id}', { params: { path: { tenant_id: id } } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['tenants'] }); setConfirmDeleteId(null) },
    onError: (e: Error) => console.error(e.message),
  })

  const tenants = data?.data ?? []
  const pendingTenant = confirmDeleteId ? tenants.find(t => t.id === confirmDeleteId) : null

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tenants</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage all platform tenants and their status.</p>
        </div>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-2" />New Tenant</Button>
      </div>

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Name</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Status</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Created</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 rounded-lg" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No tenants yet"
          description="Create your first tenant to start managing properties."
          action={<Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-2" />New Tenant</Button>}
        />
      ) : (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Name</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Status</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Created</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenants.map(t => (
                <TableRow key={t.id} className="hover:bg-gray-50 transition-colors">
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
                        onClick={() => setConfirmDeleteId(t.id)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title="New Tenant">
        <div className="space-y-4 pt-1">
          <div>
            <Label>Name *</Label>
            <Input value={name} onChange={e => setName(e.target.value)} placeholder="Acme Properties" autoFocus className="mt-1" />
          </div>
          <Button className="w-full" onClick={() => name && createMutation.mutate(name)} disabled={!name || createMutation.isPending}>
            {createMutation.isPending ? <Spinner className="mx-auto" /> : 'Create Tenant'}
          </Button>
        </div>
      </Modal>

      <ConfirmDialog
        open={confirmDeleteId !== null}
        title={`Delete "${pendingTenant?.name ?? ''}"`}
        description="This is irreversible. All data associated with this tenant will be permanently removed."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => confirmDeleteId && deleteMutation.mutate(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </div>
  )
}
