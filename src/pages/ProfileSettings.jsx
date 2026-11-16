import { useState } from 'react'
import { 
  User, 
  Phone, 
  Lock, 
  Save, 
  Eye, 
  EyeOff, 
  MapPin, 
  Calendar, 
  MessageCircle,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { profilesApi, authApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'
import EmailChangeCard from '../components/profile/EmailChangeCard'

export default function ProfileSettings() {
  const { user, profile, refreshProfile } = useAuth()
  const { success, error: toastError } = useToast()
  const [form, setForm] = useState({
    name: profile?.name ?? '',
    phone: profile?.phone ?? '',
    location: profile?.location ?? '',
    dob: profile?.dob ?? '',
    gender: profile?.gender ?? '',
    notification_pref: profile?.notification_pref ?? 'both',
  })
  const [passwords, setPasswords] = useState({ currentPwd: '', newPwd: '', confirm: '' })
  const [showPwd, setShowPwd] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  const saveProfile = async (e) => {
    e.preventDefault()
    if (!user) return
    setSavingProfile(true)
    try {
      await profilesApi.update(user.id, {
        name: form.name,
        phone: form.phone,
        location: form.location,
        dob: form.dob || null,
        gender: form.gender || null,
        notification_pref: form.notification_pref,
        updated_at: new Date().toISOString(),
      })
      setSavingProfile(false)
      success('Profile updated')
      await refreshProfile()
    } catch (err) {
      setSavingProfile(false)
      toastError(err.message)
    }
  }

  const savePassword = async (e) => {
    e.preventDefault()
    if (!passwords.currentPwd) {
      toastError('Please enter your current password')
      return
    }
    if (passwords.newPwd !== passwords.confirm) {
      toastError('Passwords do not match')
      return
    }
    if (passwords.newPwd.length < 6) {
      toastError('Password must be at least 6 characters')
      return
    }
    setSavingPassword(true)
    try {
      await authApi.changePassword({
        currentPassword: passwords.currentPwd,
        newPassword: passwords.newPwd,
      })

      // Keep the Supabase credential in sync when a Supabase session is active
      if (supabase?.auth) {
        try {
          await supabase.auth.updateUser({ password: passwords.newPwd })
        } catch (_) {}
      }

      success('Password updated')
      setPasswords({ currentPwd: '', newPwd: '', confirm: '' })
    } catch (err) {
      if (err.code === 'NO_LOCAL_CREDENTIALS' && supabase?.auth) {
        const { error: sbError } = await supabase.auth.updateUser({ password: passwords.newPwd })
        if (sbError) {
          toastError(sbError.message)
        } else {
          success('Password updated')
          setPasswords({ currentPwd: '', newPwd: '', confirm: '' })
        }
      } else {
        toastError(err.message)
      }
    } finally {
      setSavingPassword(false)
    }
  }

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }))
  const updatePwd = (field, value) => setPasswords(p => ({ ...p, [field]: value }))

  const roleLabel = { buyer: 'Buyer', owner: 'Property Owner', admin: 'Administrator' }

  return (
    <div className="min-h-screen bg-neutral-50 dark:bg-neutral-950 pb-12 transition-colors">
      <div className="bg-white dark:bg-neutral-900 border-b border-neutral-100 dark:border-neutral-800 transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">Profile Settings</h1>
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">
            Manage your account credentials, contact info, and preferences
          </p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Avatar + role */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 flex items-center gap-5 transition-colors">
          <div className="w-20 h-20 bg-blue-600 rounded-full flex items-center justify-center text-white text-3xl font-bold shrink-0 shadow-sm">
            {profile?.name?.charAt(0).toUpperCase() ?? 'U'}
          </div>
          <div>
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white">{profile?.name}</h2>
            <p className="text-neutral-500 dark:text-neutral-400 text-sm">{user?.email}</p>
            <span className={`inline-block mt-1 text-xs font-semibold px-2.5 py-1 rounded-lg capitalize ${
              profile?.role === 'admin' 
                ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400' 
                : profile?.role === 'owner' 
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400' 
                : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'
            }`}>
              {profile?.role ? roleLabel[profile.role] : ''}
            </span>
          </div>
        </div>

        {/* Dedicated Email Address Card with OTP Re-Verification */}
        <EmailChangeCard />

        {/* Profile form */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 transition-colors">
          <h3 className="font-semibold text-neutral-900 dark:text-white mb-5 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Personal Information
          </h3>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => update('name', e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={e => update('phone', e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 transition text-sm"
                    placeholder="+1 234 567 8900"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Location
                </label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    type="text"
                    value={form.location}
                    onChange={e => update('location', e.target.value)}
                    placeholder="City, Country"
                    className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white placeholder-neutral-400 transition text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Date of Birth
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                  <input
                    type="date"
                    value={form.dob}
                    onChange={e => update('dob', e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                  Gender
                </label>
                <select
                  value={form.gender}
                  onChange={e => update('gender', e.target.value)}
                  className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                >
                  <option value="">Prefer not to say</option>
                  <option value="male">Male</option>
                  <option value="female">Female</option>
                  <option value="other">Other</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5 flex items-center gap-1.5">
                  <MessageCircle className="w-3.5 h-3.5 text-blue-500" />
                  Notification Preference
                </label>
                <select
                  value={form.notification_pref}
                  onChange={e => update('notification_pref', e.target.value)}
                  className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                >
                  <option value="sms">SMS only</option>
                  <option value="whatsapp">WhatsApp only</option>
                  <option value="both">SMS & WhatsApp</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingProfile}
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl transition text-sm"
              >
                {savingProfile ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </div>

        {/* Password form */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 transition-colors">
          <h3 className="font-semibold text-neutral-900 dark:text-white mb-5 flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Change Password
          </h3>
          <form onSubmit={savePassword} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                value={passwords.currentPwd}
                onChange={e => updatePwd('currentPwd', e.target.value)}
                required
                autoComplete="current-password"
                className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                New Password
              </label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={passwords.newPwd}
                  onChange={e => updatePwd('newPwd', e.target.value)}
                  required
                  minLength={6}
                  className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm pr-12"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(s => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">
                Confirm New Password
              </label>
              <input
                type={showPwd ? 'text' : 'password'}
                value={passwords.confirm}
                onChange={e => updatePwd('confirm', e.target.value)}
                required
                className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                placeholder="••••••••"
              />
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="flex items-center gap-2 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-800 dark:hover:bg-neutral-700 disabled:opacity-50 text-white font-semibold px-5 py-2.5 rounded-xl transition text-sm"
              >
                {savingPassword ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Lock className="w-4 h-4" />
                )}
                Update Password
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
