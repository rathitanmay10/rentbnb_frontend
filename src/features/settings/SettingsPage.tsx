import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import type { User } from '@/store/auth'
import { useAuth } from '@/hooks/useAuth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'

// --- Schemas ---

const profileSchema = z.object({
  first_name: z.string().optional(),
  last_name: z.string().optional(),
})

const passwordSchema = z
  .object({
    old_password: z.string().min(1, 'Required'),
    new_password: z.string().min(8, 'Minimum 8 characters'),
    confirm_password: z.string().min(1, 'Required'),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  })

type ProfileForm = z.infer<typeof profileSchema>
type PasswordForm = z.infer<typeof passwordSchema>

export default function SettingsPage() {
  const { user } = useAuth()
  const { setUser, clearAuth } = useAuthStore()
  const navigate = useNavigate()

  // Section-level feedback state
  const [profileError, setProfileError] = useState('')
  const [profileSuccess, setProfileSuccess] = useState('')
  const [profileLoading, setProfileLoading] = useState(false)

  const [pwError, setPwError] = useState('')
  const [pwSuccess, setPwSuccess] = useState('')
  const [pwLoading, setPwLoading] = useState(false)

  const [deleteError, setDeleteError] = useState('')
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false)

  const pwTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (pwTimerRef.current) clearTimeout(pwTimerRef.current) }, [])

  // --- Profile form ---
  const profileForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      first_name: user?.first_name ?? '',
      last_name: user?.last_name ?? '',
    },
  })

  async function onProfileSubmit(data: ProfileForm) {
    setProfileError(''); setProfileSuccess(''); setProfileLoading(true)
    try {
      const res = await apiClient.PATCH('/api/v1/users/me', { body: data })
      if (res.error) { setProfileError((res.error as { error: string }).error); return }
      setUser(res.data as User)
      setProfileSuccess('Profile updated.')
    } catch { setProfileError('Failed to update profile.') } finally { setProfileLoading(false) }
  }

  // --- Password form ---
  const pwForm = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) })

  async function onPasswordSubmit(data: PasswordForm) {
    setPwError(''); setPwSuccess(''); setPwLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/auth/change-password', {
        body: { old_password: data.old_password, new_password: data.new_password },
      })
      if (res.error) { setPwError((res.error as { error: string }).error); return }
      setPwSuccess('Password changed. Please log in again.')
      pwTimerRef.current = setTimeout(() => { clearAuth(); navigate('/login') }, 1500)
    } catch { setPwError('Failed to change password.') } finally { setPwLoading(false) }
  }

  // --- Delete account ---
  async function onDeleteAccount() {
    setDeleteError(''); setDeleteLoading(true)
    try {
      const res = await apiClient.DELETE('/api/v1/users/me')
      if (res.error) { setDeleteError((res.error as { error: string }).error); return }
      clearAuth()
      navigate('/login')
    } catch { setDeleteError('Failed to delete account.') } finally { setDeleteLoading(false) }
  }

  return (
    <div className="p-8 max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
        <p className="text-sm text-gray-500 mt-1">Manage your profile, password, and account preferences.</p>
      </div>

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="Delete your account?"
        description="This will permanently delete your account and all associated data. This action cannot be undone."
        confirmLabel="Yes, delete my account"
        cancelLabel="Cancel"
        loading={deleteLoading}
        onConfirm={() => { setConfirmDeleteOpen(false); onDeleteAccount() }}
        onCancel={() => setConfirmDeleteOpen(false)}
      />

      {/* Profile Section */}
      <Card className="rounded-xl border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>Profile</CardTitle>
          <p className="text-sm text-gray-500">Update your display name.</p>
        </CardHeader>
        <CardContent>
          {profileError && <Alert variant="destructive" className="mb-3">{profileError}</Alert>}
          {profileSuccess && <Alert variant="success" className="mb-3">{profileSuccess}</Alert>}
          <form onSubmit={profileForm.handleSubmit(onProfileSubmit)} className="space-y-3">
            <div>
              <Label>First Name</Label>
              <Input {...profileForm.register('first_name')} placeholder="First name" />
              {profileForm.formState.errors.first_name && (
                <p className="text-red-600 text-xs mt-1">{profileForm.formState.errors.first_name.message}</p>
              )}
            </div>
            <div>
              <Label>Last Name</Label>
              <Input {...profileForm.register('last_name')} placeholder="Last name" />
              {profileForm.formState.errors.last_name && (
                <p className="text-red-600 text-xs mt-1">{profileForm.formState.errors.last_name.message}</p>
              )}
            </div>
            <Button type="submit" disabled={profileLoading}>
              {profileLoading ? <Spinner className="mx-auto" /> : 'Save Changes'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Password Section */}
      <Card className="rounded-xl border border-gray-200 shadow-sm">
        <CardHeader>
          <CardTitle>Change Password</CardTitle>
          <p className="text-sm text-gray-500">Choose a strong password. You'll be signed out after changing it.</p>
        </CardHeader>
        <CardContent>
          {pwError && <Alert variant="destructive" className="mb-3">{pwError}</Alert>}
          {pwSuccess && <Alert variant="success" className="mb-3">{pwSuccess}</Alert>}
          <form onSubmit={pwForm.handleSubmit(onPasswordSubmit)} className="space-y-3">
            <div>
              <Label>Current Password</Label>
              <Input type="password" {...pwForm.register('old_password')} placeholder="••••••••" />
              {pwForm.formState.errors.old_password && (
                <p className="text-red-600 text-xs mt-1">{pwForm.formState.errors.old_password.message}</p>
              )}
            </div>
            <div>
              <Label>New Password</Label>
              <Input type="password" {...pwForm.register('new_password')} placeholder="••••••••" />
              {pwForm.formState.errors.new_password && (
                <p className="text-red-600 text-xs mt-1">{pwForm.formState.errors.new_password.message}</p>
              )}
            </div>
            <div>
              <Label>Confirm New Password</Label>
              <Input type="password" {...pwForm.register('confirm_password')} placeholder="••••••••" />
              {pwForm.formState.errors.confirm_password && (
                <p className="text-red-600 text-xs mt-1">{pwForm.formState.errors.confirm_password.message}</p>
              )}
            </div>
            <Button type="submit" disabled={pwLoading}>
              {pwLoading ? <Spinner className="mx-auto" /> : 'Update Password'}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Danger Zone Section */}
      <Card className="rounded-xl border border-red-200 shadow-sm">
        <CardHeader>
          <CardTitle className="text-red-600">Danger Zone</CardTitle>
          <p className="text-sm text-red-500">Irreversible actions — proceed with caution.</p>
        </CardHeader>
        <CardContent>
          {deleteError && <Alert variant="destructive" className="mb-3">{deleteError}</Alert>}
          <p className="text-sm text-gray-600 mb-4">
            Permanently delete your account and all associated data. This action cannot be undone.
          </p>
          <Button variant="destructive" onClick={() => setConfirmDeleteOpen(true)} disabled={deleteLoading}>
            {deleteLoading ? <Spinner className="mx-auto" /> : 'Delete Account'}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
