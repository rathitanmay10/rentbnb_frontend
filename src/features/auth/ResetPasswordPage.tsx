import { useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { CheckCircle } from 'lucide-react'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'

const schema = z.object({
  new_password: z.string().min(8, 'Min 8 chars'),
  confirm_password: z.string(),
}).refine(d => d.new_password === d.confirm_password, { message: 'Passwords must match', path: ['confirm_password'] })

type FormData = z.infer<typeof schema>

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const tenantId = useAuthStore(s => s.tenantId)

  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormData) {
    setError(''); setLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/auth/reset-password', {
        body: { token, new_password: data.new_password },
        headers: tenantId ? { 'tenant-id': tenantId } : {},
      })
      if (res.error) { setError((res.error as { error: string }).error); return }
      setDone(true)
    } catch { setError('Reset failed') } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md rounded-xl border border-gray-200 shadow-sm">
        <CardHeader className="p-8 pb-6 text-center space-y-2">
          <div className="text-xl font-bold text-red-600">RentBnB</div>
          <CardTitle className="text-2xl font-bold tracking-tight">New password</CardTitle>
        </CardHeader>
        <CardContent className="px-8 py-6">
          {done ? (
            <div className="text-center space-y-4">
              <CheckCircle className="mx-auto h-12 w-12 text-green-600" />
              <Alert variant="success">Password reset successfully!</Alert>
              <Link to="/login" className="inline-block text-sm bg-red-600 text-white rounded-md px-4 py-2 hover:bg-red-700">Go to Login</Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {error && <Alert variant="destructive">{error}</Alert>}
              <div className="space-y-2"><Label>New password</Label><Input type="password" {...register('new_password')} />{errors.new_password && <p className="text-xs text-red-600 mt-1">{errors.new_password.message}</p>}</div>
              <div className="space-y-2"><Label>Confirm password</Label><Input type="password" {...register('confirm_password')} />{errors.confirm_password && <p className="text-xs text-red-600 mt-1">{errors.confirm_password.message}</p>}</div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Reset password'}</Button>
            </form>
          )}
        </CardContent>
        <CardFooter className="px-8 py-6 justify-center border-t border-gray-100"><Link to="/login" className="text-sm text-red-600 hover:underline">Back to login</Link></CardFooter>
      </Card>
    </div>
  )
}
