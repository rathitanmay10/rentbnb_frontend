import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Modal } from '@/components/ui/modal'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Plus, Trash2, ToggleRight, ToggleLeft } from 'lucide-react'

const schema = z.object({
  email: z.string().email(), username: z.string().min(3),
  password: z.string().min(8), first_name: z.string().optional(), last_name: z.string().optional(),
})
type FormData = z.infer<typeof schema>

export default function AdminUsersPage() {
  const [showModal, setShowModal] = useState(false)
  const [formError, setFormError] = useState('')
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['users'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/users/', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const createMutation = useMutation({
    mutationFn: (body: FormData) => apiClient.POST('/api/v1/users/', { body: { ...body, role: 'MANAGER' } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['users'] }); setShowModal(false) },
    onError: () => setFormError('Failed to create user'),
  })

  const toggleMutation = useMutation({
    mutationFn: (data: { id: string; nextValue: boolean }) => apiClient.PATCH('/api/v1/users/{user_id}', { params: { path: { user_id: data.id } }, body: { is_active: data.nextValue } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.DELETE('/api/v1/users/{user_id}', { params: { path: { user_id: id } } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  })

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })
  const users = data?.data ?? []
  const ROLE_VARIANT: Record<string, 'default' | 'info' | 'warning' | 'success'> = { GUEST: 'default', MANAGER: 'info', TENANT_ADMIN: 'warning', SUPER_ADMIN: 'success' }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Users</h1>
        <Button onClick={() => setShowModal(true)}><Plus size={16} className="mr-2" />Create Manager</Button>
      </div>
      {isLoading ? <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div> : (
        <div className="bg-white rounded-lg border border-gray-200">
          <Table>
            <TableHeader><TableRow><TableHead>Username</TableHead><TableHead>Email</TableHead><TableHead>Role</TableHead><TableHead>Status</TableHead><TableHead></TableHead></TableRow></TableHeader>
            <TableBody>
              {users.map(u => (
                <TableRow key={u.id}>
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell>{u.email}</TableCell>
                  <TableCell><Badge variant={ROLE_VARIANT[u.role] ?? 'default'}>{u.role}</Badge></TableCell>
                  <TableCell><Badge variant={u.is_active ? 'success' : 'destructive'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                  <TableCell><div className="flex gap-2"><Button variant="ghost" size="icon" title={u.is_active ? 'Deactivate' : 'Activate'} onClick={() => toggleMutation.mutate({ id: u.id, nextValue: !u.is_active })}>{u.is_active ? <ToggleRight size={14} className="text-green-600" /> : <ToggleLeft size={14} className="text-gray-400" />}</Button><Button variant="ghost" size="icon" className="text-red-500" onClick={() => { if (confirm('Delete user?')) deleteMutation.mutate(u.id) }}><Trash2 size={14} /></Button></div></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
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
