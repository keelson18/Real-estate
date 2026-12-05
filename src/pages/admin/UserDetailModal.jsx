import { useState, useEffect } from 'react'
import {
  X, Mail, Phone, MapPin, Calendar, User, Shield, BadgeCheck,
  AlertCircle, Clock, Star, MessageCircle, Eye, ChevronDown, Ban,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { adminApi } from '../../services/api'
import { useToast } from '../../contexts/ToastContext'
import { formatDate, formatDateTime, stringToHue } from '../../lib/format'
import { RoleBadge, StatusBadge } from '../../components/ui/Badge'
import ConfirmModal from '../../components/ConfirmModal'
import { ROLE_LABELS, assignableRolesFor } from '../../lib/constants'

function VerificationBadge({ verified, label }) {
  return (
    <div className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-sm transition-colors ${
      verified ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-900/40 text-emerald-700 dark:text-emerald-300' : 'bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-500 dark:text-neutral-400'
    }`}>
      {verified
        ? <BadgeCheck className="w-4 h-4 text-emerald-500 shrink-0" />
        : <AlertCircle className="w-4 h-4 text-neutral-400 shrink-0" />
      }
      <span className="font-medium flex-1">{label}</span>
      <span className={`text-xs font-semibold px-1.5 py-0.5 rounded-lg ${
        verified ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300' : 'bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400'
      }`}>
        {verified ? 'Verified' : 'Pending'}
      </span>
    </div>
  )
}

function StarRow({ value }) {
  const num = typeof value === 'number' && !isNaN(value) ? value : Number(value) || 0
  return (
    <span className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} className={`w-3.5 h-3.5 ${i <= num ? 'text-yellow-400 fill-yellow-400' : 'text-neutral-200 dark:text-neutral-700 fill-neutral-200 dark:fill-neutral-700'}`} />
      ))}
    </span>
  )
}

export default function UserDetailModal({ user, actorRole, onClose, onUpdated, onToggleActive }) {
  const { success, error: toastError } = useToast()
  const [tab, setTab] = useState('profile')
  const [reviews, setReviews] = useState([])
  const [bookings, setBookings] = useState([])
  const [loadingReviews, setLoadingReviews] = useState(false)
  const [loadingBookings, setLoadingBookings] = useState(false)
  const [newRole, setNewRole] = useState(user.role)
  const [confirmRole, setConfirmRole] = useState(false)
  const [savingRole, setSavingRole] = useState(false)

  useEffect(() => { setNewRole(user.role) }, [user.role])

  useEffect(() => {
    if (tab === 'reviews')   fetchReviews()
    if (tab === 'bookings')  fetchBookings()
  }, [tab])

  const fetchReviews = async () => {
    setLoadingReviews(true)
    try {
      if (supabase) {
        const { data } = await supabase.from('reviews').select('*').eq('reviewee_id', user.id).order('created_at', { ascending: false })
        setReviews(data ?? [])
      } else {
        setReviews([])
      }
    } catch (_) {
      setReviews([])
    } finally {
      setLoadingReviews(false)
    }
  }

  const fetchBookings = async () => {
    setLoadingBookings(true)
    try {
      if (supabase) {
        const { data } = await supabase
          .from('viewing_requests')
          .select('id, status, created_at, properties(title, price)')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(25)
        setBookings((data ?? []).map((r) => ({
          id: r.id,
          property_title: r.properties?.title ?? '—',
          amount: r.properties?.price ?? 0,
          status: r.status,
          date: r.created_at,
        })))
      } else {
        setBookings([])
      }
    } catch (_) {
      setBookings([])
    } finally {
      setLoadingBookings(false)
    }
  }

  const applyRoleChange = async () => {
    setSavingRole(true)
    let error = null
    try {
      // Role changes are authorised and audited by the server logic tier
      await adminApi.updateUserRole(user.id, newRole)
    } catch (err) {
      error = err
    }
    setSavingRole(false)
    setConfirmRole(false)
    if (error) { toastError(error.message || 'Failed to update role'); return }
    success(`Role updated to ${newRole}`)
    onUpdated({ ...user, role: newRole })
  }

  const notifLabel = {
    in_app: 'In-app only', email: 'Email (when configured)', both: 'In-app & email',
  }

  const statusColors = {
    pending: 'bg-yellow-100 text-yellow-700',
    accepted: 'bg-emerald-100 text-emerald-700',
    rejected: 'bg-red-100 text-red-600',
  }

  const validReviews = Array.isArray(reviews) ? reviews.filter(r => r && typeof r.rating === 'number' && !isNaN(r.rating)) : []
  const avgRating = validReviews.length > 0
    ? (validReviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / validReviews.length).toFixed(1)
    : null

  const TABS = [
    { id: 'profile',  label: 'Profile' },
    { id: 'bookings', label: 'Bookings' },
    { id: 'reviews',  label: 'Reviews' },
    { id: 'role',     label: 'Role Mgmt' },
  ]

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="bg-white dark:bg-neutral-900 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col border border-neutral-100 dark:border-neutral-800 transition-colors">
        {/* Header */}
        <div className="flex items-center gap-4 p-5 border-b border-neutral-100 dark:border-neutral-800 shrink-0">
          <div
            className="w-14 h-14 rounded-full flex items-center justify-center text-white text-2xl font-bold shrink-0"
            style={{ backgroundColor: `hsl(${stringToHue(user?.id || user?.email || user?.name)},55%,48%)` }}
          >
            {user.name?.charAt(0).toUpperCase() ?? '?'}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-neutral-900 dark:text-white truncate">{user.name}</h2>
            <p className="text-sm text-neutral-500 dark:text-neutral-400 truncate">{user.email}</p>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <RoleBadge role={user.role} />
              <StatusBadge status={user.is_active ? 'active' : 'suspended'} />
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {!['admin', 'super_admin'].includes(user.role) && (
              <button
                onClick={() => onToggleActive(user)}
                title={user.is_active ? 'Suspend user' : 'Restore user'}
                className={`p-2 rounded-xl transition min-w-[36px] min-h-[36px] flex items-center justify-center ${
                  user.is_active
                    ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950/60'
                    : 'text-emerald-500 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                }`}
              >
                <Ban className="w-4 h-4" />
              </button>
            )}
            <button onClick={onClose} className="p-2 text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-xl transition min-w-[36px] min-h-[36px] flex items-center justify-center">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-neutral-100 dark:border-neutral-800 px-5 shrink-0 overflow-x-auto">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition ${
                tab === t.id ? 'border-blue-600 dark:border-blue-400 text-blue-600 dark:text-blue-400' : 'border-transparent text-neutral-500 dark:text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* PROFILE */}
          {tab === 'profile' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-3">Basic Information</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    { icon: Mail,     label: 'Email',       value: user.email },
                    { icon: Phone,    label: 'Phone',       value: user.phone || '—' },
                    { icon: MapPin,   label: 'Location',    value: user.location || '—' },
                    { icon: Calendar, label: 'Date of Birth', value: user.dob ? formatDate(user.dob) : '—' },
                    { icon: User,     label: 'Gender',      value: user.gender ?? '—' },
                    { icon: Clock,    label: 'Last Active', value: formatDateTime(user.last_active) },
                  ].map(({ icon: Icon, label, value }) => (
                    <div key={label} className="flex items-center gap-3 p-3 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl">
                      <Icon className="w-4 h-4 text-neutral-400 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs text-neutral-400 dark:text-neutral-500">{label}</div>
                        <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200 truncate capitalize">{value}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-3">Notification Preference</h3>
                <div className="flex items-center gap-3 p-3 bg-neutral-50 dark:bg-neutral-800/60 rounded-xl">
                  <MessageCircle className="w-4 h-4 text-blue-500 dark:text-blue-400 shrink-0" />
                  <div>
                    <div className="text-xs text-neutral-400 dark:text-neutral-500">Channel</div>
                    <div className="text-sm font-medium text-neutral-800 dark:text-neutral-200">{notifLabel[user.notification_pref] ?? '—'}</div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-3">Verification Status</h3>
                <div className="space-y-2">
                  <VerificationBadge verified={user.email_verified} label="Email Verified" />
                  <VerificationBadge verified={user.phone_verified} label="Phone Verified" />
                  <VerificationBadge verified={user.id_verified}    label="ID Verified" />
                </div>
              </div>

              <p className="text-xs text-neutral-400 dark:text-neutral-500">
                Joined {formatDate(user.created_at)}
              </p>
            </div>
          )}

          {/* BOOKINGS */}
          {tab === 'bookings' && (
            loadingBookings ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : bookings.length === 0 ? (
              <div className="text-center py-12 text-neutral-400 dark:text-neutral-500">
                <Eye className="w-8 h-8 mx-auto mb-2 opacity-30" />
                <p className="text-sm">No viewing requests yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-neutral-100 dark:border-neutral-800">
                      {['Property', 'Price', 'Status', 'Date'].map(h => (
                        <th key={h} className="text-left pb-3 px-1 text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-50 dark:divide-neutral-800">
                    {bookings.map(b => (
                      <tr key={b.id}>
                        <td className="py-3 pr-4 px-1 font-medium text-neutral-800 dark:text-neutral-200 max-w-[160px] truncate">{b.property_title}</td>
                        <td className="py-3 pr-4 px-1 text-neutral-600 dark:text-neutral-400">${(Number(b.amount) || 0).toLocaleString()}</td>
                        <td className="py-3 pr-4 px-1">
                          <span className={`text-xs font-semibold px-2 py-0.5 rounded-lg capitalize ${statusColors[b.status] ?? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300'}`}>
                            {b.status}
                          </span>
                        </td>
                        <td className="py-3 px-1 text-neutral-400 dark:text-neutral-500 text-xs whitespace-nowrap">{formatDate(b.date)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            loadingReviews ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.length > 0 && (
                  <div className="flex items-center gap-4 p-4 bg-neutral-50 dark:bg-neutral-800/60 rounded-2xl">
                    <div className="text-center">
                      <div className="text-4xl font-black text-neutral-900 dark:text-white">{avgRating}</div>
                      <div className="text-xs text-neutral-400 dark:text-neutral-500 mt-0.5">avg rating</div>
                    </div>
                    <div>
                      <StarRow value={Math.round(Number(avgRating))} />
                      <div className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">{reviews.length} review{reviews.length !== 1 ? 's' : ''}</div>
                    </div>
                  </div>
                )}
                {reviews.length === 0 ? (
                  <div className="text-center py-12 text-neutral-400 dark:text-neutral-500">
                    <Star className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-sm">No reviews yet</p>
                  </div>
                ) : reviews.map(r => (
                  <div key={r.id} className="border border-neutral-100 dark:border-neutral-800 rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-medium text-neutral-800 dark:text-neutral-200 text-sm">{r.reviewer_name}</div>
                      <div className="flex items-center gap-2">
                        <StarRow value={r.rating} />
                        <span className="text-xs text-neutral-400 dark:text-neutral-500">{formatDate(r.created_at)}</span>
                      </div>
                    </div>
                    <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">{r.comment}</p>
                    <div className="flex flex-wrap gap-3 mt-2 pt-2 border-t border-neutral-50 dark:border-neutral-800">
                      {r.reviewer_phone && (
                        <a href={`tel:${r.reviewer_phone}`} className="text-xs text-neutral-400 hover:text-emerald-600 dark:hover:text-emerald-400 transition">
                          📞 {r.reviewer_phone}
                        </a>
                      )}
                      {r.reviewer_email && (
                        <a href={`mailto:${r.reviewer_email}`} className="text-xs text-neutral-400 hover:text-blue-600 dark:hover:text-blue-400 transition truncate max-w-[200px]">
                          ✉️ {r.reviewer_email}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          )}

          {/* ROLE MANAGEMENT */}
          {tab === 'role' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-2">Current Role</h3>
                <RoleBadge role={user.role} />
              </div>

              <div>
                <h3 className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 uppercase tracking-wide mb-3">Assign New Role</h3>
                <div className="relative">
                  <select
                    value={newRole}
                    onChange={e => setNewRole(e.target.value)}
                    className="w-full px-4 py-3 border border-neutral-200 dark:border-neutral-700 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 appearance-none bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white pr-10 min-h-[44px]"
                  >
                    <option value="buyer">Buyer</option>
                    {assignableRolesFor(actorRole).filter(r => r !== 'buyer').map(role => (
                      <option key={role} value={role}>{ROLE_LABELS[role] ?? role}</option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400 pointer-events-none" />
                </div>

                {newRole !== user.role && (
                  <div className="mt-3 p-3 bg-yellow-50 dark:bg-yellow-950/60 border border-yellow-200 dark:border-yellow-900/60 rounded-xl text-xs text-yellow-800 dark:text-yellow-300 flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    This will change the user's access level immediately.
                  </div>
                )}

                <button
                  disabled={newRole === user.role || savingRole}
                  onClick={() => setConfirmRole(true)}
                  className="mt-4 w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-xl text-sm font-semibold transition flex items-center justify-center gap-2 min-h-[44px]"
                >
                  {savingRole
                    ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    : <Shield className="w-4 h-4" />
                  }
                  Apply Role Change
                </button>
              </div>

              <div className="space-y-2">
                {[
                  { role: 'buyer', desc: 'Browse listings, save favourites and message owners.' },
                  { role: 'renter', desc: 'Browse rentals, request viewings and message landlords.' },
                  { role: 'owner', desc: 'List properties, respond to inquiries, manage requests.' },
                  { role: 'agent', desc: 'Manage listings and clients on behalf of property owners.' },
                  { role: 'agency', desc: 'Manage an agency profile and its affiliated agents.' },
                  { role: 'admin', desc: 'Manage users, verify listings and review audit data.' },
                  { role: 'super_admin', desc: 'Full platform control, including privileged role assignment.' },
                ].map(({ role, desc }) => (
                  <div key={role} className={`flex items-start gap-3 p-3 rounded-xl border ${role === newRole ? 'border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/40' : 'border-neutral-100 dark:border-neutral-800'}`}>
                    <RoleBadge role={role} />
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {confirmRole && (
        <ConfirmModal
          title={`Change role to ${newRole}?`}
          message={`${user.name}'s role will change from "${user.role}" to "${newRole}" immediately.`}
          confirmLabel="Yes, change role"
          danger={false}
          onConfirm={applyRoleChange}
          onCancel={() => setConfirmRole(false)}
        />
      )}
    </div>
  )
}
