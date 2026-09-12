import { useState, useRef, useEffect } from 'react'
import { 
  User, 
  Phone, 
  Mail, 
  Lock, 
  Save, 
  Eye, 
  EyeOff, 
  MapPin, 
  Calendar, 
  MessageCircle,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Edit3,
  X,
  Zap
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { profilesApi, authApi } from '../services/api'
import { useAuth } from '../contexts/AuthContext'
import { useToast } from '../contexts/ToastContext'

export default function ProfileSettings() {
  const { user, profile, refreshProfile, updateCurrentUserEmail } = useAuth()
  const { success, error: toastError } = useToast()
  const [form, setForm] = useState({
    name: profile?.name ?? '',
    phone: profile?.phone ?? '',
    location: profile?.location ?? '',
    dob: profile?.dob ?? '',
    gender: profile?.gender ?? '',
    notification_pref: profile?.notification_pref ?? 'both',
  })
  const [passwords, setPasswords] = useState({ newPwd: '', confirm: '' })
  const [showPwd, setShowPwd] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)

  // Email Change State
  const [isChangingEmail, setIsChangingEmail] = useState(false)
  const [emailStep, setEmailStep] = useState('input') // 'input' | 'otp'
  const [newEmail, setNewEmail] = useState('')
  const [emailOtpDigits, setEmailOtpDigits] = useState(['', '', '', '', '', ''])
  const [emailOtpPreview, setEmailOtpPreview] = useState(null)
  const [emailDeliveryInfo, setEmailDeliveryInfo] = useState(null)
  const [emailCountdown, setEmailCountdown] = useState(0)
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false)
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false)
  const [emailError, setEmailError] = useState('')
  const emailOtpInputsRef = useRef([])

  useEffect(() => {
    let timer
    if (emailCountdown > 0) {
      timer = setInterval(() => {
        setEmailCountdown(prev => (prev <= 1 ? 0 : prev - 1))
      }, 1000)
    }
    return () => clearInterval(timer)
  }, [emailCountdown])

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
    if (passwords.newPwd !== passwords.confirm) { toastError('Passwords do not match'); return }
    if (passwords.newPwd.length < 6) { toastError('Password must be at least 6 characters'); return }
    setSavingPassword(true)
    const { error: err } = await supabase.auth.updateUser({ password: passwords.newPwd })
    setSavingPassword(false)
    if (err) toastError(err.message)
    else { success('Password updated'); setPasswords({ newPwd: '', confirm: '' }) }
  }

  // --- EMAIL CHANGE & OTP HANDLERS ---

  const handleStartEmailChange = () => {
    setIsChangingEmail(true)
    setEmailStep('input')
    setNewEmail('')
    setEmailError('')
    setEmailOtpDigits(['', '', '', '', '', ''])
  }

  const handleCancelEmailChange = () => {
    setIsChangingEmail(false)
    setEmailStep('input')
    setNewEmail('')
    setEmailError('')
    setEmailOtpDigits(['', '', '', '', '', ''])
  }

  const handleSendEmailOtp = async (e) => {
    e?.preventDefault?.()
    const trimmed = newEmail.trim().toLowerCase()
    if (!trimmed || !trimmed.includes('@')) {
      setEmailError('Please enter a valid email address.')
      return
    }

    if (trimmed === user?.email?.toLowerCase()) {
      setEmailError('The new email must be different from your current email address.')
      return
    }

    setSendingEmailOtp(true)
    setEmailError('')

    try {
      const res = await authApi.sendOtp({
        email: trimmed,
        name: profile?.name,
        purpose: 'email_verification',
      })

      if (res?.error && !res?.success) {
        setEmailError(res.error)
        setSendingEmailOtp(false)
        return
      }

      setEmailDeliveryInfo(res)
      if (res?.previewCode) {
        setEmailOtpPreview(res.previewCode)
      }
      setEmailCountdown(60)
      setEmailOtpDigits(['', '', '', '', '', ''])
      setEmailStep('otp')
      setTimeout(() => emailOtpInputsRef.current[0]?.focus(), 150)
    } catch (err) {
      setEmailError(err.message || 'Failed to dispatch verification code. Please try again.')
    } finally {
      setSendingEmailOtp(false)
    }
  }

  const handleOtpDigitChange = (index, value) => {
    if (value.length > 1) {
      value = value.slice(-1)
    }
    if (!/^\d*$/.test(value)) return

    const updated = [...emailOtpDigits]
    updated[index] = value
    setEmailOtpDigits(updated)

    if (value && index < 5) {
      emailOtpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !emailOtpDigits[index] && index > 0) {
      emailOtpInputsRef.current[index - 1]?.focus()
    }
  }

  const handleOtpPaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').trim()
    const digitsOnly = pasted.replace(/\D/g, '').slice(0, 6)
    if (!digitsOnly) return

    const updated = ['', '', '', '', '', '']
    for (let i = 0; i < digitsOnly.length; i++) {
      updated[i] = digitsOnly[i]
    }
    setEmailOtpDigits(updated)
    const focusIdx = Math.min(digitsOnly.length, 5)
    emailOtpInputsRef.current[focusIdx]?.focus()
  }

  const handleAutofillEmailOtp = () => {
    if (!emailOtpPreview) return
    const digits = emailOtpPreview.split('').slice(0, 6)
    setEmailOtpDigits(digits)
    emailOtpInputsRef.current[5]?.focus()
  }

  const handleResendEmailOtp = async () => {
    if (emailCountdown > 0 || sendingEmailOtp) return
    setEmailError('')
    setSendingEmailOtp(true)
    try {
      const res = await authApi.sendOtp({
        email: newEmail.trim().toLowerCase(),
        name: profile?.name,
        purpose: 'email_verification',
      })
      if (res?.previewCode) {
        setEmailOtpPreview(res.previewCode)
      }
      setEmailDeliveryInfo(res)
      setEmailCountdown(60)
      setEmailOtpDigits(['', '', '', '', '', ''])
      emailOtpInputsRef.current[0]?.focus()
    } catch (err) {
      setEmailError(err.message || 'Failed to resend code.')
    } finally {
      setSendingEmailOtp(false)
    }
  }

  const handleVerifyAndUpdateEmail = async (e) => {
    e?.preventDefault?.()
    const fullCode = emailOtpDigits.join('')
    if (fullCode.length < 6) {
      setEmailError('Please enter the complete 6-digit verification code.')
      return
    }

    setVerifyingEmailOtp(true)
    setEmailError('')

    const trimmed = newEmail.trim().toLowerCase()

    try {
      // 1. Verify code
      const verifyRes = await authApi.verifyOtp({
        email: trimmed,
        code: fullCode,
      })

      if (!verifyRes?.verified) {
        setEmailError(verifyRes?.message || 'Invalid or expired verification code.')
        setVerifyingEmailOtp(false)
        return
      }

      // 2. Commit email change on server
      await authApi.changeEmail({
        userId: user.id,
        newEmail: trimmed,
        token: verifyRes.token,
      })

      // 3. Update Supabase auth if connected
      try {
        await supabase.auth.updateUser({ email: trimmed })
      } catch (_) {}

      // 4. Update React Context and storage
      updateCurrentUserEmail(trimmed)
      await refreshProfile()

      success(`Email successfully updated to ${trimmed}!`)
      setIsChangingEmail(false)
      setEmailStep('input')
      setNewEmail('')
    } catch (err) {
      setEmailError(err.message || 'Failed to update email. Please try again.')
    } finally {
      setVerifyingEmailOtp(false)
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
          <p className="text-neutral-500 dark:text-neutral-400 text-sm mt-0.5">Manage your account credentials, contact info, and preferences</p>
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
            <span className={`inline-block mt-1 text-xs font-semibold px-2.5 py-1 rounded-lg capitalize ${profile?.role === 'admin' ? 'bg-red-100 dark:bg-red-950/60 text-red-700 dark:text-red-400' : profile?.role === 'owner' ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400' : 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'}`}>
              {profile?.role ? roleLabel[profile.role] : ''}
            </span>
          </div>
        </div>

        {/* Dedicated Email Address Card with OTP Verification */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 transition-colors shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-neutral-900 dark:text-white flex items-center gap-2">
              <Mail className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              Email Address
            </h3>
            {!isChangingEmail && (
              <button
                type="button"
                onClick={handleStartEmailChange}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition border border-blue-200 dark:border-blue-800"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Change Email
              </button>
            )}
          </div>

          {!isChangingEmail ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/60 border border-neutral-200 dark:border-neutral-700/80 gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                    <span>{user?.email}</span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                      <CheckCircle2 className="w-3 h-3" />
                      Verified
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                    Primary account identifier used for security alerts, notifications, and sign in.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-neutral-800/80 border border-blue-200 dark:border-blue-800/80 space-y-4 animate-in fade-in duration-200">
              <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-neutral-700">
                <div className="flex items-center gap-2 text-sm font-semibold text-neutral-900 dark:text-white">
                  <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                  {emailStep === 'input' ? 'Change Email Address' : 'Verify New Email Address'}
                </div>
                <button
                  type="button"
                  onClick={handleCancelEmailChange}
                  className="text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200 p-1 rounded-lg hover:bg-neutral-200 dark:hover:bg-neutral-700 transition"
                  title="Cancel"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {emailError && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs flex items-start gap-2.5">
                  <div className="w-2 h-2 rounded-full bg-rose-500 mt-1 shrink-0 animate-ping" />
                  <div className="flex-1">{emailError}</div>
                </div>
              )}

              {/* Step 1: Input New Email */}
              {emailStep === 'input' && (
                <form onSubmit={handleSendEmailOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-300 mb-1.5">
                      New Email Address
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                      <input
                        type="email"
                        value={newEmail}
                        onChange={e => setNewEmail(e.target.value)}
                        required
                        placeholder="new.email@example.com"
                        className="w-full pl-10 pr-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white transition text-sm"
                      />
                    </div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1.5">
                      We will dispatch a 6-digit OTP code to verify ownership of this new email.
                    </p>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={handleCancelEmailChange}
                      className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl transition"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={sendingEmailOtp || !newEmail}
                      className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-xl transition text-xs shadow-sm shadow-blue-600/30"
                    >
                      {sendingEmailOtp ? (
                        <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Send Verification Code</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                  </div>
                </form>
              )}

              {/* Step 2: Verify 6-digit OTP */}
              {emailStep === 'otp' && (
                <form onSubmit={handleVerifyAndUpdateEmail} className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
                    <span>
                      Verification code dispatched to <strong className="text-neutral-900 dark:text-white">{newEmail}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setEmailStep('input')}
                      className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
                    >
                      <Edit3 className="w-3 h-3" />
                      Edit Email
                    </button>
                  </div>

                  {emailDeliveryInfo?.deliveredToInbox ? (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Code sent to your inbox. Please check your inbox and spam folder.</span>
                    </div>
                  ) : (
                    <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-neutral-600 dark:text-neutral-300 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 text-blue-500 shrink-0" />
                      <span>Enter the 6-digit code below to confirm this email address.</span>
                    </div>
                  )}

                  {/* 6 Digit Input Boxes */}
                  <div className="py-1">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600 dark:text-neutral-400 mb-2 text-center">
                      Enter 6-Digit Code
                    </label>
                    <div className="flex items-center justify-center gap-2 sm:gap-2.5" onPaste={handleOtpPaste}>
                      {emailOtpDigits.map((digit, idx) => (
                        <input
                          key={idx}
                          ref={el => (emailOtpInputsRef.current[idx] = el)}
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          maxLength={1}
                          value={digit}
                          onChange={e => handleOtpDigitChange(idx, e.target.value)}
                          onKeyDown={e => handleOtpKeyDown(idx, e)}
                          className={`w-10 h-12 text-center text-xl font-bold rounded-xl bg-white dark:bg-neutral-900 text-neutral-900 dark:text-white border transition-all focus:outline-none focus:scale-105 ${
                            digit 
                              ? 'border-blue-500 ring-1 ring-blue-500 shadow-sm' 
                              : 'border-neutral-200 dark:border-neutral-700 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Preview / Sandbox Autofill */}
                  {emailOtpPreview && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <Zap className="w-4 h-4 text-amber-500 shrink-0" />
                        <div>
                          <span className="text-neutral-600 dark:text-neutral-300 font-medium">Demo Code: </span>
                          <span className="font-mono font-bold text-amber-600 dark:text-amber-400 tracking-wider text-sm px-1.5 py-0.5 rounded bg-white dark:bg-neutral-900 border border-amber-500/30">
                            {emailOtpPreview}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleAutofillEmailOtp}
                        className="px-2 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/30 transition text-[11px]"
                      >
                        Autofill
                      </button>
                    </div>
                  )}

                  {/* Submit and Resend */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                    <div className="text-xs text-neutral-500 dark:text-neutral-400">
                      {emailCountdown > 0 ? (
                        <span>Resend available in <strong className="text-blue-600 dark:text-blue-400 font-mono">{emailCountdown}s</strong></span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendEmailOtp}
                          disabled={sendingEmailOtp}
                          className="text-blue-600 dark:text-blue-400 font-semibold hover:underline flex items-center gap-1"
                        >
                          <RefreshCw className={`w-3 h-3 ${sendingEmailOtp ? 'animate-spin' : ''}`} />
                          Resend Code
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 w-full sm:w-auto">
                      <button
                        type="button"
                        onClick={handleCancelEmailChange}
                        className="px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl transition flex-1 sm:flex-initial"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={verifyingEmailOtp || emailOtpDigits.join('').length < 6}
                        className="flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-4 py-2 rounded-xl transition text-xs shadow-sm shadow-blue-600/30 flex-1 sm:flex-initial"
                      >
                        {verifyingEmailOtp ? (
                          <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <>
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Verify & Update Email</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>

        {/* Profile form */}
        <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-100 dark:border-neutral-800 p-6 transition-colors">
          <h3 className="font-semibold text-neutral-900 dark:text-white mb-5 flex items-center gap-2">
            <User className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            Personal Information
          </h3>
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Full Name</label>
                <input
                  type="text"
                  value={form.name}
                  onChange={e => update('name', e.target.value)}
                  required
                  className="w-full px-4 py-2.5 border border-neutral-200 dark:border-neutral-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white transition text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Phone Number</label>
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
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Location</label>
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
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Date of Birth</label>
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
                <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Gender</label>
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
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">New Password</label>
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
                <button type="button" onClick={() => setShowPwd(s => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-200">
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-1.5">Confirm New Password</label>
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

