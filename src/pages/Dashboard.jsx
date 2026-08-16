import { useAuth } from '../contexts/AuthContext'
import { Navigate } from 'react-router-dom'
import OwnerDashboard from './OwnerDashboard'
import BuyerDashboard from './BuyerDashboard'

export default function Dashboard() {
  const { profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (!profile) return <Navigate to="/login" />
  if (profile.role === 'admin') return <Navigate to="/admin" />
  if (profile.role === 'owner') return <OwnerDashboard />
  return <BuyerDashboard />
}
