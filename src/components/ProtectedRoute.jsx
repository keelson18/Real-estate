import { Navigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function ProtectedRoute({ children, roles }) {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user) return <Navigate to="/login" replace />

  // If roles are required, wait for profile to load before making access decision
  if (roles) {
    if (!profile) return null
    if (!roles.includes(profile.role)) return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}
