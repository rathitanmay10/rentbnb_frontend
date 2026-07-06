import { useState } from 'react'
import { useNavigate, useLocation, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import type { User } from '@/store/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'

type Tab = 'password' | 'otp'
type OtpStep = 1 | 2

const pwSchema = z.object({ email: z.string().email(), password: z.string().min(1) })
const otpSchema = z.object({ email: z.string().email(), otp: z.string().length(6) })

type PwForm = z.infer<typeof pwSchema>
type OtpForm = z.infer<typeof otpSchema>

export default function LoginPage() {
  const [tab, setTab] = useState<Tab>('password')
  const [otpStep, setOtpStep] = useState<OtpStep>(1)
  const [otpEmail, setOtpEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [isSuperAdmin, setIsSuperAdmin] = useState(false)
  const { setTokens, setUser, setTenantId } = useAuthStore()
  const navigate = useNavigate()
  const location = useLocation()

  // When Super Admin checkbox toggled, clear/restore tenantId so middleware skips/adds the header
  function handleSuperAdminToggle(checked: boolean) {
    setIsSuperAdmin(checked)
    if (checked) {
      setTenantId('')
    } else {
      setTenantId((import.meta.env.VITE_TENANT_ID as string) ?? '')
    }
  }

  async function afterLogin(access: string, refresh: string) {
    setTokens(access, refresh)
    const { data } = await apiClient.GET('/api/v1/users/me')
    if (data) {
      setUser(data as User)
      const role = (data as User).role
      const from = (location.state as { from?: { pathname: string } } | null)?.from?.pathname
      if (from) return navigate(from, { replace: true })
      if (role === 'GUEST') navigate('/properties')
      else if (role === 'TENANT_ADMIN' || role === 'MANAGER') navigate('/dashboard')
      else navigate('/super/dashboard')
    }
  }

  const pwForm = useForm<PwForm>({ resolver: zodResolver(pwSchema) })
  const otpForm = useForm<OtpForm>({ resolver: zodResolver(otpSchema) })

  async function onPasswordSubmit(data: PwForm) {
    setError(''); setLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/auth/login', { body: data })
      if (res.error) { setError((res.error as { error: string }).error); return }
      await afterLogin(res.data!.access, res.data!.refresh)
    } catch { setError('Login failed') } finally { setLoading(false) }
  }

  async function onOtpEmailSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/auth/login-otp', { body: { email: otpEmail } })
      if (res.error) { setError((res.error as { error: string }).error); return }
      setOtpStep(2)
      otpForm.setValue('email', otpEmail)
    } catch { setError('Failed to send OTP') } finally { setLoading(false) }
  }

  async function onOtpVerify(data: OtpForm) {
    setError(''); setLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/auth/verify-otp', { body: data })
      if (res.error) { setError((res.error as { error: string }).error); return }
      await afterLogin(res.data!.access, res.data!.refresh)
    } catch { setError('OTP verification failed') } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Wordmark */}
        <div className="text-center">
          <span className="text-3xl font-extrabold tracking-tight text-red-600">RentBnB</span>
          <p className="mt-1 text-sm text-gray-500">Sign in to your account</p>
        </div>

        <Card className="rounded-xl border border-gray-200 shadow-sm">
          <CardContent className="pt-6 space-y-5">
            {/* Super-admin toggle */}
            <label className="flex items-center gap-2 cursor-pointer select-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 transition-colors">
              <input
                type="checkbox"
                checked={isSuperAdmin}
                onChange={e => handleSuperAdminToggle(e.target.checked)}
                className="rounded"
              />
              Super Admin login (no tenant)
            </label>

            {/* Tab switcher */}
            <div className="flex gap-2 rounded-lg bg-gray-100 p-1">
              {(['password', 'otp'] as Tab[]).map((t) => (
                <button
                  key={t}
                  onClick={() => { setTab(t); setError('') }}
                  className={`flex-1 rounded-md py-1.5 text-sm font-medium transition-all ${
                    tab === t
                      ? 'bg-white text-red-600 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {t === 'password' ? 'Password' : 'OTP (Passwordless)'}
                </button>
              ))}
            </div>

            {error && <Alert variant="destructive">{error}</Alert>}

            {tab === 'password' && (
              <form onSubmit={pwForm.handleSubmit(onPasswordSubmit)} className="space-y-4">
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input type="email" {...pwForm.register('email')} placeholder="you@example.com" />
                </div>
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label>Password</Label>
                    <Link to="/forgot-password" className="text-xs text-red-600 hover:underline">Forgot?</Link>
                  </div>
                  <Input type="password" {...pwForm.register('password')} placeholder="••••••••" />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Login'}</Button>
              </form>
            )}

            {tab === 'otp' && otpStep === 1 && (
              <form onSubmit={onOtpEmailSubmit} className="space-y-4">
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input type="email" value={otpEmail} onChange={e => setOtpEmail(e.target.value)} placeholder="you@example.com" required />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Send OTP'}</Button>
              </form>
            )}

            {tab === 'otp' && otpStep === 2 && (
              <form onSubmit={otpForm.handleSubmit(onOtpVerify)} className="space-y-4">
                <p className="text-sm text-gray-500">OTP sent to <strong>{otpEmail}</strong></p>
                <div className="space-y-1">
                  <Label>6-digit OTP</Label>
                  <Input {...otpForm.register('otp')} placeholder="123456" maxLength={6} />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Verify OTP'}</Button>
                <button type="button" onClick={() => setOtpStep(1)} className="text-xs text-gray-500 hover:underline w-full text-center">Back</button>
              </form>
            )}
          </CardContent>
          <CardFooter className="justify-center text-sm text-gray-500 pb-6">
            No account?&nbsp;<Link to="/register" className="text-red-600 hover:underline font-medium">Sign up</Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
