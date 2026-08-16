import { Link } from 'react-router-dom'
import { Home, Search } from 'lucide-react'

export default function NotFound() {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center text-center px-4">
      <div className="text-8xl font-black text-neutral-200 mb-4">404</div>
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">Page Not Found</h1>
      <p className="text-neutral-500 mb-8 max-w-sm">
        The page you're looking for doesn't exist or has been moved.
      </p>
      <div className="flex gap-3">
        <Link
          to="/"
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-xl transition"
        >
          <Home className="w-4 h-4" />
          Go Home
        </Link>
        <Link
          to="/explore"
          className="flex items-center gap-2 border border-neutral-200 hover:bg-neutral-50 text-neutral-700 font-semibold px-5 py-2.5 rounded-xl transition"
        >
          <Search className="w-4 h-4" />
          Explore
        </Link>
      </div>
    </div>
  )
}
