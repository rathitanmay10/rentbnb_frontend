import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Plus, ToggleRight, ToggleLeft } from 'lucide-react'

const ROLE_VARIANT: Record<string, 'default' | 'info' | 'warning' | 'success' | 'destructive'> = {
  GUEST: 'default', MANAGER: 'info', TENANT_ADMIN: 'warning', SUPER_ADMIN: 'success',
}
const PAGE_SIZE = 20

const createSchema = z.object({
  username: z.string().min(3, 'Min 3 chars'),
  email: z.string().email(),
  password: z.string().min(8, 'Min 8 chars'),
  role: z.enum(['GUEST', 'MANAGER', 'TENANT_ADMIN']),
  tenant_id: z.string().optional(),
  first_name: z.string().optional(),
  last_name: z.string().optional(),
})
type CreateForm = z.infer<typeof createSchema>

export default function SuperUsersPage() {
  const [role, setRole] = useState('')
  const [skip, setSkip] = useState(0)
  const [showModal, setShowModal] = useState(false)
  const [formError, setFormError] = useState('')
  const qc = useQueryClient()

  const { data, isLoading } = useQuery({
    queryKey: ['super-users', role, skip],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/users/', { params: { query: { skip, limit: PAGE_SIZE } } })
      return res.data
    },
  })

  const { data: tenantsData } = useQuery({
    queryKey: ['tenants-list'],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/tenants/', { params: { query: { skip: 0, limit: 100 } } })
      return res.data
    },
  })

  const tenants = tenantsData?.data ?? []

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<CreateForm>({
    resolver: zodResolver(createSchema),
    defaultValues: { role: 'GUEST' },
  })

  const createMutation = useMutation({
    mutationFn: async (form: CreateForm) => {
      const body = {
        ...form,
        tenant_id: form.role === 'SUPER_ADMIN' || !form.tenant_id ? undefined : form.tenant_id,
      }
      const res = await apiClient.POST('/api/v1/users/', { body })
      if (res.error) throw new Error((res.error as { error?: string }).error ?? 'Failed')
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-users'] })
      setShowModal(false)
      reset()
      setFormError('')
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const toggleMutation = useMutation({
    mutationFn: async (id: string, next: boolean) => {
      const res = await apiClient.PATCH('/api/v1/users/{user_id}', { params: { path: { user_id: id } }, body: { is_active: next } })
      if (res.error) throw new Error((res.error as { error?: string }).error ?? 'Failed')
      return res.data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-users'] })
    },
    onError: (e: Error) => console.error('Toggle error:', e.message),
  })

  const users = data?.data ?? []
  const total = data?.total ?? 0

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">All Users</h1>
        <div className="flex gap-3 items-center">
          <Select value={role} onChange={e => { setRole(e.target.value); setSkip(0) }} className="w-44">
            <option value="">All roles</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="TENANT_ADMIN">Tenant Admin</option>
            <option value="MANAGER">Manager</option>
            <option value="GUEST">Guest</option>
          </Select>
          <Button onClick={() => { setFormError(''); reset(); setShowModal(true) }}><Plus size={16} className="mr-2" />Create User</Button>
        </div>
      </div>
      {isLoading ? <div className="flex justify-center py-10"><Spinner className="h-8 w-8" /></div> : (
        <>
          <div className="bg-white rounded-lg border border-gray-200">
            <Table>
              <TableHeader><TableRow><TableHead>Email</TableHead><TableHead>Username</TableHead><TableHead>Role</TableHead><TableHead>Tenant</TableHead><TableHead>Status</TableHead><TableHead>Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {users.map(u => (
                  <TableRow key={u.id}>
                    <TableCell>{u.email}</TableCell>
                    <TableCell>{u.username}</TableCell>
                    <TableCell><Badge variant={ROLE_VARIANT[u.role] ?? 'default'}>{u.role}</Badge></TableCell>
                    <TableCell className="text-gray-400 font-mono text-xs">{u.tenant_id ? u.tenant_id.slice(0, 8) + '…' : '—'}</TableCell>
                    <TableCell><Badge variant={u.is_active ? 'success' : 'destructive'}>{u.is_active ? 'Active' : 'Inactive'}</Badge></TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={u.is_active ? 'Deactivate' : 'Activate'}
                        onClick={() => toggleMutation.mutate(u.id, !u.is_active)}
                        disabled={toggleMutation.isPending}
                      >
                        {u.is_active ? (
                          <ToggleRight className="text-green-500" size={20} />
                        ) : (
                          <ToggleLeft className="text-gray-400" size={20} />
                        )}
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {users.length === 0 && <TableRow><TableCell colSpan={6} className="text-center text-gray-400 py-8">No users</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
          {total > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-4 mt-4">
              <Button variant="outline" size="sm" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))}>Previous</Button>
              <span className="text-sm text-gray-500">{Math.floor(skip / PAGE_SIZE) + 1} / {Math.ceil(total / PAGE_SIZE)}</span>
              <Button variant="outline" size="sm" disabled={skip + PAGE_SIZE >= total} onClick={() => setSkip(skip + PAGE_SIZE)}>Next</Button>
            </div>
          )}
        </>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Create User">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-3">
          {formError && <Alert variant="destructive">{formError}</Alert>}
          <div className="grid grid-cols-2 gap-3">
            <div><Label>First name</Label><Input {...register('first_name')} /></div>
            <div><Label>Last name</Label><Input {...register('last_name')} /></div>
          </div>
          <div><Label>Email *</Label><Input type="email" {...register('email')} />{errors.email && <p className="text-xs text-red-600">{errors.email.message}</p>}</div>
          <div><Label>Username *</Label><Input {...register('username')} />{errors.username && <p className="text-xs text-red-600">{errors.username.message}</p>}</div>
          <div><Label>Password *</Label><Input type="password" {...register('password')} />{errors.password && <p className="text-xs text-red-600">{errors.password.message}</p>}</div>
          <div>
            <Label>Role</Label>
            <Select {...register('role')}>
              <option value="GUEST">Guest</option>
              <option value="MANAGER">Manager</option>
              <option value="TENANT_ADMIN">Tenant Admin</option>
            </Select>
          </div>
          <div>
            <Label>Tenant *</Label>
            <Select {...register('tenant_id')}>
              <option value="">— select tenant —</option>
              {tenants.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
            {errors.tenant_id && <p className="text-xs text-red-600">{errors.tenant_id.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting || createMutation.isPending}>
            {(isSubmitting || createMutation.isPending) ? <Spinner className="mx-auto" /> : 'Create User'}
          </Button>
        </form>
      </Modal>
    </div>
  )
}
