import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/button'

export default function Forbidden() {
  return (
    <div className="flex flex-col items-center justify-center min-h-screen gap-4">
      <h1 className="text-6xl font-bold text-gray-200">403</h1>
      <p className="text-gray-500">You don't have permission to view this page.</p>
      <Button><Link to="/">Go home</Link></Button>
    </div>
  )
}
