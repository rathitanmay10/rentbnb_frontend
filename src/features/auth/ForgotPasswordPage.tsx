import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle } from 'lucide-react'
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
      <Card className="w-full max-w-md rounded-xl border border-gray-200 shadow-sm">
        <CardHeader className="p-8 pb-6 text-center space-y-2">
          <div className="text-xl font-bold text-red-600">RentBnB</div>
          <CardTitle className="text-2xl font-bold tracking-tight">Reset password</CardTitle>
        </CardHeader>
        <CardContent className="px-8 py-6">
          {sent ? (
            <div className="text-center space-y-4">
              <CheckCircle className="mx-auto h-12 w-12 text-green-600" />
              <Alert variant="success">If that email is registered, you'll receive a reset link shortly.</Alert>
            </div>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              {error && <Alert variant="destructive">{error}</Alert>}
              <div className="space-y-2"><Label>Email</Label><Input type="email" value={email} onChange={e => setEmail(e.target.value)} required /></div>
              <Button type="submit" className="w-full" disabled={loading}>{loading ? <Spinner className="mx-auto" /> : 'Send reset link'}</Button>
            </form>
          )}
        </CardContent>
        <CardFooter className="px-8 py-6 justify-center border-t border-gray-100"><Link to="/login" className="text-sm text-red-600 hover:underline">Back to login</Link></CardFooter>
      </Card>
    </div>
  )
}
