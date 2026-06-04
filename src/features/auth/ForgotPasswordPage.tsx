import { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiClient } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from '@/components/ui/card'
import { Alert } from '@/components/ui/alert'
import { Spinner } from '@/components/ui/spinner'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const tenantId = useAuthStore(s => s.tenantId)

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(''); setLoading(true)
    try {
      const res = await apiClient.POST('/api/v1/auth/forgot-password', {
        body: { email },
        headers: tenantId ? { 'tenant-id': tenantId } : {},
      })
      if (res.error) { setError((res.error as { error: string }).error); return }
      setSent(true)
    } catch { setError('Request failed') } finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md">
        <CardHeader><CardTitle className="text-center text-2xl">Reset password</CardTitle></CardHeader>
        <CardContent>
          {sent ? (
            <Alert variant="success">If that email is registered, you'll receive a reset link shortly.</Alert>
          ) : (
            <form onSubmit={onSubmit} className="space-y-3">
              {error && <Alert variant="destructive">{error}</Alert>}
              <div><Label>Email</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Send reset link'}</Button>
            </form>
          )}
        </CardContent>
        <CardFooter className="justify-center"><Link to="/login" className="text-sm text-red-600 hover:underline">Back to login</Link></CardFooter>
      </Card>
    </div>
  )
}
