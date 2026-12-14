import { lazy, Suspense } from 'react'
import { Box, CircularProgress } from '@mui/material'
import { BrowserRouter, Routes, Route, useLocation, Outlet, Navigate } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import { ToastProvider } from './contexts/ToastContext'
import { ThemeProvider } from './contexts/ThemeContext'
import Navbar from './components/Navbar'
import ProtectedRoute from './components/ProtectedRoute'
import ErrorBoundary from './components/ui/ErrorBoundary'
import { useAuth } from './contexts/AuthContext'

const Home = lazy(() => import('./pages/Home'))
const Explore = lazy(() => import('./pages/Explore'))
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const PropertyDetail = lazy(() => import('./pages/PropertyDetail'))
const Favorites = lazy(() => import('./pages/Favorites'))
const Messages = lazy(() => import('./pages/Messages'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const ProfileSettings = lazy(() => import('./pages/ProfileSettings'))
const NotFound = lazy(() => import('./pages/NotFound'))
const AdminLayout = lazy(() => import('./features/admin/AdminLayout'))
const AdminOverview = lazy(() => import('./features/admin/AdminOverview'))
const UserManagement = lazy(() => import('./features/admin/UserManagement'))
const PropertyManagement = lazy(() => import('./features/admin/PropertyManagement'))
const NotificationLogs = lazy(() => import('./features/admin/NotificationLogs'))
const AuditLogs = lazy(() => import('./features/admin/AuditLogs'))
const PlatformSettings = lazy(() => import('./features/admin/PlatformSettings'))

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

function PageLoader() {
  return (
    <Box sx={{ minHeight: '55vh', display: 'grid', placeItems: 'center' }}>
      <CircularProgress aria-label="Loading page" />
    </Box>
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
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/buy" element={<Explore defaultTransaction="sale" />} />
          <Route path="/rent" element={<Explore defaultTransaction="rent" />} />
          <Route path="/property/:id" element={<PropertyDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/favorites" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
          <Route path="/messages" element={<ProtectedRoute><Messages /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><ProfileSettings /></ProtectedRoute>} />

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
      </Suspense>
    </>
  )
}
