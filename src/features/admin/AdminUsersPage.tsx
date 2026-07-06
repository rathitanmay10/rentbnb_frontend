import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient, unwrap } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Plus, Trash2, ToggleRight, ToggleLeft, Users } from 'lucide-react'

const schema = z.object({
  email: z.string().email(), username: z.string().min(3),
  password: z.string().min(8), first_name: z.string().optional(), last_name: z.string().optional(),
})
type FormData = z.infer<typeof schema>

export default function AdminUsersPage() {
  const [showModal, setShowModal] = useState(false)
  const [formError, setFormError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/users/', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const createMutation = useMutation({
    mutationFn: async (body: FormData) => unwrap(await apiClient.POST('/api/v1/users/', { body: { ...body, role: 'MANAGER' } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setShowModal(false) },
    onError: (e: Error) => setFormError(e.message),
  })

  const toggleMutation = useMutation({
    mutationFn: async (data: { id: string; nextValue: boolean }) => unwrap(await apiClient.PATCH('/api/v1/users/{user_id}', { params: { path: { user_id: data.id } }, body: { is_active: data.nextValue } })),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
    onError: (e: Error) => console.error(e.message),
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => unwrap(await apiClient.DELETE('/api/v1/users/{user_id}', { params: { path: { user_id: id } } })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setConfirmDeleteId(null) },
    onError: (e: Error) => console.error(e.message),
  })

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })
  const users = data?.data ?? []
  const ROLE_VARIANT: Record<string, 'default' | 'info' | 'warning' | 'success'> = { GUEST: 'default', MANAGER: 'info', TENANT_ADMIN: 'warning', SUPER_ADMIN: 'success' }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Users</h1>
          <p className="text-sm text-gray-500 mt-0.5">Manage manager accounts and user access</p>
        </div>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-2" />Create Manager</Button>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <Table>
          <TableHeader>
            <TableRow className="bg-gray-50">
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Username</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Email</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Role</TableHead>
              <TableHead className="uppercase text-xs tracking-wide text-gray-500">Status</TableHead>
              <TableHead></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-24" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-40" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-16 rounded-md" /></TableCell>
                </TableRow>
              ))
            ) : users.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="p-0">
                  <EmptyState
                    icon={Users}
                    title="No users found"
                    description="Create a manager account to get started."
                  />
                </TableCell>
              </TableRow>
            ) : (
              users.map(u => (
                <TableRow key={u.id} className="hover:bg-gray-50 transition-colors">
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge variant={ROLE_VARIANT[u.role] ?? 'default'}>{u.role}</Badge></TableCell>
                  <TableCell><Badge variant={u.is_active ? 'success' : 'destructive'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button variant="ghost" size="icon" title={u.is_active ? 'Deactivate' : 'Activate'} onClick={() => toggleMutation.mutate({ id: u.id, nextValue: !u.is_active })}>
                        {u.is_active ? <ToggleRight size={14} className="text-green-600" /> : <ToggleLeft size={14} className="text-gray-400" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-500" onClick={() => setConfirmDeleteId(u.id)}>
                        <Trash2 size={14} />
                      </Button>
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
        title="Delete user?"
        description="This will permanently remove the user account. This action cannot be undone."
        confirmLabel="Delete"
        loading={deleteMutation.isPending}
        onConfirm={() => confirmDeleteId && deleteMutation.mutate(confirmDeleteId)}
        onCancel={() => setConfirmDeleteId(null)}
      />

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Create Manager">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-3">
          {formError && <Alert variant="destructive">{formError}</Alert>}
          <div className="grid grid-cols-2 gap-3">
            <div><Label>First name</Label><Input {...register('first_name')} /></div>
            <div><Label>Last name</Label><Input {...register('last_name')} /></div>
          </div>
          <div><Label>Email *</Label><Input type="email" {...register('email')} />{errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}</div>
          <div><Label>Username *</Label><Input {...register('username')} />{errors.username && <p className="text-xs text-red-600">{errors.username.message}</p>}</div>
          <div><Label>Password *</Label><Input type="password" {...register('password')} />{errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}</div>
          <Button type="submit" className="w-full" disabled={createMutation.isPending}>{createMutation.isPending ? <Spinner className="mx-auto" /> : 'Create'}</Button>
        </form>
      </Modal>
    </div>
  )
}
