import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Users, Bell, Menu, X, Shield,
  LogOut, Home, ChevronRight, Building2, FileText, Settings,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Avatar } from '../../components/ui/Table'

const NAV = [
  { to: '/admin',                end: true, icon: LayoutDashboard, label: 'Overview' },
  { to: '/admin/users',                     icon: Users,           label: 'Users' },
  { to: '/admin/properties',                icon: Building2,       label: 'Properties' },
  { to: '/admin/notifications',             icon: Bell,            label: 'Notifications' },
  { to: '/admin/audit',                     icon: FileText,        label: 'Audit Logs' },
  { to: '/admin/settings',                  icon: Settings,        label: 'Settings' },
]

function Sidebar({ mobile, name, email, onClose, onSignOut }) {
  return (
    <aside className={`${mobile ? 'flex' : 'hidden lg:flex'} flex-col w-64 bg-slate-900 dark:bg-neutral-900 text-white h-full flex-shrink-0 border-r border-slate-800 dark:border-neutral-800`}>
      <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-700/60 dark:border-neutral-800">
        <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center shrink-0">
          <Shield className="w-5 h-5 text-white" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-bold text-white leading-tight">XProperty Admin</div>
          <div className="text-xs text-slate-400">Control Panel</div>
        </div>
        {mobile && onClose && (
          <button onClick={onClose} className="ml-auto p-2 -mr-2 text-slate-400 hover:text-white transition min-w-[44px] min-h-[44px] flex items-center justify-center" aria-label="Close menu">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto">
        {NAV.map(({ to, end, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[40px] ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-400 hover:bg-slate-800 dark:hover:bg-neutral-800 hover:text-white'
              }`
            }
          >
            <Icon className="w-4 h-4 shrink-0" />
            {label}
          </NavLink>
        ))}

        <div className="pt-3 mt-3 border-t border-slate-700/60 dark:border-neutral-800">
          <NavLink
            to="/"
            onClick={onClose}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:bg-slate-800 dark:hover:bg-neutral-800 hover:text-white transition-colors min-h-[40px]"
          >
            <Home className="w-4 h-4 shrink-0" />
            Back to Site
          </NavLink>
        </div>
      </nav>

      <div className="px-4 py-4 border-t border-slate-700/60 dark:border-neutral-800">
        <div className="flex items-center gap-2.5 mb-3">
          <Avatar name={name} size="sm" />
          <div className="min-w-0">
            <div className="text-sm font-semibold text-white truncate">{name}</div>
            <div className="text-xs text-slate-400 truncate">{email}</div>
          </div>
        </div>
        <button
          onClick={onSignOut}
          className="w-full flex items-center gap-2 text-xs text-slate-400 hover:text-red-400 transition px-2 py-2 rounded-lg hover:bg-slate-800 dark:hover:bg-neutral-800 min-h-[36px]"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </aside>
  )
}

export default function AdminLayout() {
  const { profile, signOut } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const handleSignOut = async () => { await signOut(); navigate('/') }

  return (
    <div className="flex h-screen bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 overflow-hidden transition-colors">
      <Sidebar
        name={profile?.name}
        email={profile?.email}
        onSignOut={handleSignOut}
      />

      {sidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-50 flex h-full">
            <Sidebar
              mobile
              name={profile?.name}
              email={profile?.email}
              onClose={() => setSidebarOpen(false)}
              onSignOut={handleSignOut}
            />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <header className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 px-4 sm:px-6 py-3 flex items-center gap-3 shrink-0 transition-colors">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-2 -ml-1 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white rounded-xl hover:bg-neutral-100 dark:hover:bg-neutral-800 transition min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5 text-sm text-neutral-500 dark:text-neutral-400 min-w-0">
            <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <ChevronRight className="w-3.5 h-3.5 shrink-0 text-neutral-300 dark:text-neutral-600" />
            <span className="text-neutral-900 dark:text-white font-medium truncate">Admin Dashboard</span>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto bg-neutral-50 dark:bg-neutral-950 transition-colors">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
