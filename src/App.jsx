import { BrowserRouter, Routes, Route, useLocation, Outlet, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { ThemeProvider } from './contexts/ThemeContext'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import ErrorBoundary from './components/ui/ErrorBoundary'
import Home from './pages/Home'
import Explore from './pages/Explore'
import Login from './pages/Login'
import Register from './pages/Register'
import ForgotPassword from './pages/ForgotPassword'
import PropertyDetail from './pages/PropertyDetail'
import Favorites from './pages/Favorites'
import Messages from './pages/Messages'
import Dashboard from './pages/Dashboard'
import ProfileSettings from './pages/ProfileSettings'
import NotFound from './pages/NotFound'
import AdminLayout from './pages/admin/AdminLayout'
import AdminOverview from './pages/admin/AdminOverview'
import UserManagement from './pages/admin/UserManagement'
import PropertyManagement from './pages/admin/PropertyManagement'
import NotificationLogs from './pages/admin/NotificationLogs'
import AuditLogs from './pages/admin/AuditLogs'
import PlatformSettings from './pages/admin/PlatformSettings'
import { useAuth } from './contexts/AuthContext'

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <ErrorBoundary>
              <AppRoutes />
            </ErrorBoundary>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

function AdminGuard() {
  const { user, profile, loading } = useAuth()
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace />
  if (!profile) return null
  if (profile.role !== 'admin') return <Navigate to="/dashboard" replace />
  return <Outlet />
}

function AppRoutes() {
  const location = useLocation()
  const hideNav = ['/login', '/register', '/forgot-password'].includes(location.pathname)
    || location.pathname.startsWith('/admin')

  return (
    <>
      {!hideNav && <Navbar />}
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/explore" element={<Explore />} />
        <Route path="/buy" element={<Explore defaultTransaction="sale" />} />
        <Route path="/rent" element={<Explore defaultTransaction="rent" />} />
        <Route path="/property/:id" element={<PropertyDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/favorites"  element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
        <Route path="/messages"   element={<ProtectedRoute><Messages /></ProtectedRoute>} />
        <Route path="/dashboard"  element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/profile"    element={<ProtectedRoute><ProfileSettings /></ProtectedRoute>} />

        <Route element={<AdminGuard />}>
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverview />} />
            <Route path="users" element={<UserManagement />} />
            <Route path="properties" element={<PropertyManagement />} />
            <Route path="notifications" element={<NotificationLogs />} />
            <Route path="audit" element={<AuditLogs />} />
            <Route path="settings" element={<PlatformSettings />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  )
}
