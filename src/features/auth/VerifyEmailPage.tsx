import { useEffect, useState } from 'react'
import { useSearchParams, Link } from 'react-router-dom'
import { CheckCircle, XCircle } from 'lucide-react'
import { apiClient } from '@/api/client'
import { Card, CardContent } from '@/components/ui/card'
import { Spinner } from '@/components/ui/spinner'
import { Alert } from '@/components/ui/alert'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!token) { setStatus('error'); setMsg('Missing verification token.'); return }
    let cancelled = false
    apiClient.POST('/api/v1/auth/verify-email', { body: { token } }).then(res => {
      if (cancelled) return
      if (res.error) { setStatus('error'); setMsg((res.error as { error: string }).error) }
      else setStatus('success')
    }).catch(() => { if (!cancelled) { setStatus('error'); setMsg('Verification failed.') } })
    return () => { cancelled = true }
  }, [token])

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <Card className="w-full max-w-md rounded-xl border border-gray-200 shadow-sm">
        <CardContent className="p-8 space-y-6 text-center">
          <div className="text-xl font-bold text-red-600">RentBnB</div>
          {status === 'loading' && (
            <>
              <Spinner className="mx-auto h-8 w-8" />
              <p className="text-gray-500">Verifying your email...</p>
            </>
          )}
          {status === 'success' && (
            <>
              <CheckCircle className="mx-auto h-12 w-12 text-green-600" />
              <h2 className="text-xl font-semibold">Email verified!</h2>
              <p className="text-sm text-gray-500">You can now log in to your account.</p>
              <Link to="/login" className="inline-block text-sm bg-red-600 text-white rounded-md px-4 py-2 hover:bg-red-700">Go to Login</Link>
            </>
          )}
          {status === 'error' && (
            <>
              <XCircle className="mx-auto h-12 w-12 text-red-600" />
              <Alert variant="destructive">{msg}</Alert>
              <Link to="/login" className="text-sm text-red-600 hover:underline">Back to login</Link>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
