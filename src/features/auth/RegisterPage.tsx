import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Link } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'

const schema = z.object({
  first_name: z.string().optional(),
  last_name: z.string().optional(),
  email: z.string().email('Valid email required'),
  username: z.string().min(3, 'Min 3 chars'),
  password: z.string().min(8, 'Min 8 chars'),
  confirm_password: z.string(),
}).refine(d => d.password === d.confirm_password, { message: 'Passwords must match', path: ['confirm_password'] })

type FormData = z.infer<typeof schema>

export default function RegisterPage() {
  const [done, setDone] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resendMsg, setResendMsg] = useState('')
  const tenantId = useAuthStore(s => s.tenantId)

  const { register, handleSubmit, setError: setFieldError, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    setError(''); setLoading(true)
    try {
      const { confirm_password: _, ...body } = data
      const res = await apiClient.POST('/api/v1/auth/register', {
        body,
        headers: tenantId ? { 'tenant-id': tenantId } : {},
      })
      if (res.error) {
        const e = res.error as { error: string; fields?: { field: string; message: string }[] }
        if (e.fields) {
          e.fields.forEach(f => setFieldError(f.field as keyof FormData, { message: f.message }))
        } else {
          setError(e.error)
        }
        return
      }
      setRegisteredEmail(data.email)
      setDone(true)
    } catch { setError('Registration failed') } finally { setLoading(false) }
  }

  async function resend() {
    setResendMsg('')
    const res = await apiClient.POST('/api/v1/auth/resend-verification-email', { body: { email: registeredEmail } })
    setResendMsg(res.error ? 'Failed to resend' : 'Email resent!')
  }

  if (done) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <span className="text-3xl font-extrabold tracking-tight text-red-600">RentBnB</span>
        </div>
        <Card className="rounded-xl border border-gray-200 shadow-sm text-center">
          <CardContent className="pt-8 pb-8 space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-2xl">
              ✉️
            </div>
            <h2 className="text-xl font-semibold tracking-tight">Check your email</h2>
            <p className="text-sm text-gray-500">We sent a verification link to <strong>{registeredEmail}</strong></p>
            {resendMsg && <Alert variant={resendMsg.includes('Failed') ? 'destructive' : 'success'}>{resendMsg}</Alert>}
            <button onClick={resend} className="text-sm text-red-600 hover:underline font-medium">Resend email</button>
            <div><Link to="/login" className="text-sm text-gray-500 hover:underline">Back to login</Link></div>
          </CardContent>
        </Card>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Wordmark */}
        <div className="text-center">
          <span className="text-3xl font-extrabold tracking-tight text-red-600">RentBnB</span>
          <p className="mt-1 text-sm text-gray-500">Create your account</p>
        </div>

        <Card className="rounded-xl border border-gray-200 shadow-sm">
          <CardContent className="pt-6">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && <Alert variant="destructive">{error}</Alert>}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1"><Label>First name</Label><Input {...register('first_name')} placeholder="Jane" /></div>
                <div className="space-y-1"><Label>Last name</Label><Input {...register('last_name')} placeholder="Doe" /></div>
              </div>
              <div className="space-y-1">
                <Label>Email *</Label>
                <Input type="email" {...register('email')} />
                {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Username *</Label>
                <Input {...register('username')} />
                {errors.username && <p className="text-xs text-red-600 mt-1">{errors.username.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Password *</Label>
                <Input type="password" {...register('password')} />
                {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password.message}</p>}
              </div>
              <div className="space-y-1">
                <Label>Confirm password *</Label>
                <Input type="password" {...register('confirm_password')} />
                {errors.confirm_password && <p className="text-xs text-red-600 mt-1">{errors.confirm_password.message}</p>}
              </div>
              <Button type="submit" className="w-full mt-2" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Create account'}</Button>
            </form>
          </CardContent>
          <CardFooter className="justify-center text-sm text-gray-500 pb-6">
            Already have account?&nbsp;<Link to="/login" className="text-red-600 hover:underline font-medium">Login</Link>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
}
