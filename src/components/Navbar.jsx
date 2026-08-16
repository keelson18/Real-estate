import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Home, Heart, MessageCircle, LayoutDashboard, LogOut, Menu, X, Shield, UserCog } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import ThemeToggle from './ThemeToggle'

export default function Navbar() {
  const { user, profile, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [profileOpen, setProfileOpen] = useState(false)

  const handleSignOut = async () => {
    setProfileOpen(false)
    await signOut()
    navigate('/')
  }

  const isActive = (path) =>
    location.pathname === path
      ? 'text-blue-600 dark:text-blue-400 font-semibold'
      : 'text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white'

  const navLinks = [
    { to: '/', label: 'Home' },
    { to: '/explore', label: 'Explore' },
    { to: '/buy', label: 'Buy' },
    { to: '/rent', label: 'Rent' },
  ]

  return (
    <nav className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 sticky top-0 z-50 shadow-sm transition-colors duration-200">
      <div className="max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 xl:px-10">
        <div className="flex items-center justify-between h-16">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center shadow-sm">
              <Home className="w-5 h-5 text-white" />
            </div>
            <span className="text-xl font-bold text-neutral-900 dark:text-white">XProperty</span>
          </Link>

          <div className="hidden md:flex items-center gap-6">
            {navLinks.map(({ to, label }) => (
              <Link key={to} to={to} className={`text-sm transition ${isActive(to)}`}>
                {label}
              </Link>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-3">
            {/* Theme Toggle Button */}
            <ThemeToggle showMenu />

            {user ? (
              <>
                <Link to="/favorites" className={`flex items-center gap-1.5 text-sm transition ${isActive('/favorites')}`}>
                  <Heart className="w-4 h-4" />
                  Favorites
                </Link>
                <Link to="/messages" className={`flex items-center gap-1.5 text-sm transition ${isActive('/messages')}`}>
                  <MessageCircle className="w-4 h-4" />
                  Messages
                </Link>
                {profile?.role === 'admin' && (
                  <Link to="/admin" className={`flex items-center gap-1.5 text-sm transition ${isActive('/admin')}`}>
                    <Shield className="w-4 h-4" />
                    Admin
                  </Link>
                )}
                <Link to="/dashboard" className={`flex items-center gap-1.5 text-sm transition ${isActive('/dashboard')}`}>
                  <LayoutDashboard className="w-4 h-4" />
                  Dashboard
                </Link>

                {/* Profile dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setProfileOpen(o => !o)}
                    className="w-9 h-9 bg-blue-600 rounded-full flex items-center justify-center text-white text-sm font-bold hover:bg-blue-700 transition"
                  >
                    {profile?.name?.charAt(0).toUpperCase() ?? 'U'}
                  </button>
                  {profileOpen && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setProfileOpen(false)} />
                      <div className="absolute right-0 top-11 z-20 bg-white dark:bg-neutral-900 border border-neutral-100 dark:border-neutral-800 rounded-2xl shadow-xl w-52 py-2 overflow-hidden">
                        <div className="px-4 py-2 border-b border-neutral-100 dark:border-neutral-800 mb-1">
                          <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">{profile?.name}</p>
                          <p className="text-xs text-neutral-400 dark:text-neutral-500 truncate capitalize">{profile?.role}</p>
                        </div>
                        <Link
                          to="/profile"
                          onClick={() => setProfileOpen(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
                        >
                          <UserCog className="w-4 h-4" />
                          Profile Settings
                        </Link>
                        <button
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2.5 px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                        >
                          <LogOut className="w-4 h-4" />
                          Sign Out
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </>
            ) : (
              <>
                <Link to="/login" className="text-sm text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white transition">
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition shadow-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>

          <div className="flex md:hidden items-center gap-2">
            <ThemeToggle />
            <button
              className="p-2.5 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition touch-manipulation min-w-[44px] min-h-[44px] flex items-center justify-center"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-neutral-100 dark:border-neutral-800 bg-white dark:bg-neutral-900 px-4 py-4 space-y-1 shadow-lg animate-in fade-in slide-in-from-top-2 duration-200">
          {navLinks.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center px-3 py-2.5 rounded-xl text-sm font-medium transition min-h-[44px] ${
                location.pathname === to
                  ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 font-semibold'
                  : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
              }`}
            >
              {label}
            </Link>
          ))}
          {user ? (
            <div className="border-t border-neutral-100 dark:border-neutral-800 pt-3 mt-3 space-y-1">
              <div className="px-3 py-2 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl mb-2 flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {profile?.name?.charAt(0).toUpperCase() ?? 'U'}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white truncate">{profile?.name}</p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 capitalize">{profile?.role || 'User'}</p>
                </div>
              </div>
              <Link
                to="/favorites"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition min-h-[44px]"
              >
                <Heart className="w-4 h-4 text-rose-500" />
                Favorites
              </Link>
              <Link
                to="/messages"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition min-h-[44px]"
              >
                <MessageCircle className="w-4 h-4 text-blue-500" />
                Messages
              </Link>
              {profile?.role === 'admin' && (
                <Link
                  to="/admin"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition min-h-[44px]"
                >
                  <Shield className="w-4 h-4 text-purple-500" />
                  Admin Panel
                </Link>
              )}
              <Link
                to="/dashboard"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition min-h-[44px]"
              >
                <LayoutDashboard className="w-4 h-4 text-amber-500" />
                Dashboard
              </Link>
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition min-h-[44px]"
              >
                <UserCog className="w-4 h-4 text-neutral-500" />
                Profile Settings
              </Link>
              <button
                onClick={handleSignOut}
                className="flex items-center gap-2.5 w-full px-3 py-2.5 rounded-xl text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition min-h-[44px] text-left"
              >
                <LogOut className="w-4 h-4" />
                Sign Out
              </button>
            </div>
          ) : (
            <div className="border-t border-neutral-100 dark:border-neutral-800 pt-3 mt-3 space-y-2">
              <Link
                to="/login"
                onClick={() => setMobileOpen(false)}
                className="block text-center w-full px-3 py-2.5 rounded-xl text-sm font-medium text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition min-h-[44px]"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileOpen(false)}
                className="block text-center w-full bg-blue-600 hover:bg-blue-700 text-white px-3 py-2.5 rounded-xl text-sm font-semibold transition shadow-sm min-h-[44px]"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      )}
    </nav>
  )
}
