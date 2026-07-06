import { useState, useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient, unwrap } from '@/api/client'
import { Badge } from '@/components/ui/badge'
import { Select } from '@/components/ui/select'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Modal } from '@/components/ui/modal'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table'
import { Plus, ToggleRight, ToggleLeft, Users } from 'lucide-react'

const ROLE_VARIANT: Record<string, 'default' | 'info' | 'warning' | 'success' | 'destructive'> = {
  GUEST: 'default', MANAGER: 'info', TENANT_ADMIN: 'warning', SUPER_ADMIN: 'success',
}
const PAGE_SIZE = 20

const createSchema = z.object({
  username: z.string().min(3, 'Min 3 chars'),
  email: z.string().email(),
  password: z.string().min(8, 'Min 8 chars'),
  role: z.enum(['GUEST', 'MANAGER', 'TENANT_ADMIN']),
  tenant_id: z.string().min(1, 'Tenant is required'),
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

  // TODO: backend has no ?role= filter on GET /users/; client-filters up to 200 rows. Ask backend to add it for correct pagination.
  const effectiveLimit = role ? 200 : PAGE_SIZE
  const { data, isLoading } = useQuery({
    queryKey: ['super-users', role, skip],
    queryFn: async () => {
      const res = await apiClient.GET('/api/v1/users/', { params: { query: { skip: role ? 0 : skip, limit: effectiveLimit } } })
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
    mutationFn: async (form: CreateForm) => unwrap(await apiClient.POST('/api/v1/users/', { body: form })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-users'] })
      setShowModal(false)
      reset()
      setFormError('')
    },
    onError: (e: Error) => setFormError(e.message),
  })

  const toggleMutation = useMutation({
    mutationFn: async ({ id, nextValue }: { id: string; nextValue: boolean }) =>
      unwrap(await apiClient.PATCH('/api/v1/users/{user_id}', { params: { path: { user_id: id } }, body: { is_active: nextValue } })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-users'] })
    },
    onError: (e: Error) => console.error('Toggle error:', e.message),
  })

  const users = useMemo(() => {
    const all = data?.data ?? []
    return role ? all.filter(u => u.role === role) : all
  }, [data, role])
  const total = data?.total ?? 0

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">All Users</h1>
          <p className="text-sm text-gray-500 mt-0.5">View and manage every user across the platform.</p>
        </div>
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

      {isLoading ? (
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Email</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Username</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Role</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Tenant</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Status</TableHead>
                <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>
                  <TableCell><Skeleton className="h-4 w-44" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-28" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-20 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-4 w-16 font-mono" /></TableCell>
                  <TableCell><Skeleton className="h-5 w-16 rounded-full" /></TableCell>
                  <TableCell><Skeleton className="h-8 w-8 rounded-lg" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users found"
          description={role ? 'Try clearing the role filter to see all users.' : 'Create the first user to get started.'}
          action={
            !role ? (
              <Button onClick={() => { setFormError(''); reset(); setShowModal(true) }}>
                <Plus size={16} className="mr-2" />Create User
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Email</TableHead>
                  <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Username</TableHead>
                  <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Role</TableHead>
                  <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Tenant</TableHead>
                  <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Status</TableHead>
                  <TableHead className="bg-gray-50 uppercase text-xs tracking-wide text-gray-500">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map(u => (
                  <TableRow key={u.id} className="hover:bg-gray-50 transition-colors">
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
                        onClick={() => toggleMutation.mutate({ id: u.id, nextValue: !u.is_active })}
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
              </TableBody>
            </Table>
          </div>
          {!role && total > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-4">
              <Button variant="outline" size="sm" disabled={skip === 0} onClick={() => setSkip(Math.max(0, skip - PAGE_SIZE))}>Previous</Button>
              <span className="text-sm text-gray-500">{Math.floor(skip / PAGE_SIZE) + 1} / {Math.ceil(total / PAGE_SIZE)}</span>
              <Button variant="outline" size="sm" disabled={skip + PAGE_SIZE >= total} onClick={() => setSkip(skip + PAGE_SIZE)}>Next</Button>
            </div>
          )}
        </>
      )}

      <Modal open={showModal} onClose={() => setShowModal(false)} title="Create User">
        <form onSubmit={handleSubmit(d => createMutation.mutate(d))} className="space-y-4 pt-1">
          {formError && <Alert variant="destructive">{formError}</Alert>}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>First name</Label>
              <Input {...register('first_name')} className="mt-1" />
            </div>
            <div>
              <Label>Last name</Label>
              <Input {...register('last_name')} className="mt-1" />
            </div>
          </div>
          <div>
            <Label>Email *</Label>
            <Input type="email" {...register('email')} className="mt-1" />
            {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
          </div>
          <div>
            <Label>Username *</Label>
            <Input {...register('username')} className="mt-1" />
            {errors.username && <p className="text-xs text-red-600 mt-1">{errors.username.message}</p>}
          </div>
          <div>
            <Label>Password *</Label>
            <Input type="password" {...register('password')} className="mt-1" />
            {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
          </div>
          <div>
            <Label>Role</Label>
            <Select {...register('role')} className="mt-1">
              <option value="GUEST">Guest</option>
              <option value="MANAGER">Manager</option>
              <option value="TENANT_ADMIN">Tenant Admin</option>
            </Select>
          </div>
          <div>
            <Label>Tenant *</Label>
            <Select {...register('tenant_id')} className="mt-1">
              <option value="">— select tenant —</option>
              {tenants.map(t => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
            {errors.tenant_id && <p className="text-xs text-red-600 mt-1">{errors.tenant_id.message}</p>}
          </div>
          <Button type="submit" className="w-full" disabled={isSubmitting || createMutation.isPending}>
            {(isSubmitting || createMutation.isPending) ? <Spinner className="mx-auto" /> : 'Create User'}
          </Button>
        </form>
      </Modal>
    </div>
  )
}
