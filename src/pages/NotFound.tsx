import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export default function NotFound() {
  return (
    <div className="flex items-center justify-center min-h-screen bg-white px-4">
      <div className="flex flex-col items-center gap-6">
        <div>
          <h1 className="text-8xl font-bold tracking-tight text-gray-900">404</h1>
        </div>
        <div className="flex flex-col items-center gap-2">
          <h2 className="text-2xl font-bold tracking-tight text-gray-900">Page Not Found</h2>
          <p className="text-sm text-gray-500 max-w-xs text-center">The page you're looking for doesn't exist or has been moved.</p>
        </div>
        <Link to="/">
          <Button>Go home</Button>
        </Link>
      </div>
    </div>
  )
}
