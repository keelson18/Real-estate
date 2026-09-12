import { useState, useRef, useEffect } from 'react'
import {
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Edit3,
  X,
  ArrowRight,
  RefreshCw,
  Zap
} from 'lucide-react'
import { authApi } from '../../services/api'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'

export default function EmailChangeCard() {
  const { user, updateCurrentUserEmail, refreshProfile } = useAuth()
  const { success, error: toastError } = useToast()

  const [isChangingEmail, setIsChangingEmail] = useState(false)
  const [emailStep, setEmailStep] = useState('input') // 'input' | 'otp'
  const [newEmail, setNewEmail] = useState('')
  const [emailOtpDigits, setEmailOtpDigits] = useState(['', '', '', '', '', ''])
  const [emailOtpPreview, setEmailOtpPreview] = useState('')
  const [emailDeliveryInfo, setEmailDeliveryInfo] = useState(null)
  const [emailCountdown, setEmailCountdown] = useState(0)
  const [sendingEmailOtp, setSendingEmailOtp] = useState(false)
  const [verifyingEmailOtp, setVerifyingEmailOtp] = useState(false)
  const [emailError, setEmailError] = useState('')
  const emailOtpInputsRef = useRef([])

  // Countdown timer for resend
  useEffect(() => {
    let timer = null
    if (emailCountdown > 0) {
      timer = setInterval(() => {
        setEmailCountdown(c => (c <= 1 ? 0 : c - 1))
      }, 1000)
    }
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [emailCountdown])

  const handleStartEmailChange = () => {
    setIsChangingEmail(true)
    setEmailStep('input')
    setNewEmail('')
    setEmailOtpDigits(['', '', '', '', '', ''])
    setEmailError('')
  }

  const handleCancelEmailChange = () => {
    setIsChangingEmail(false)
    setEmailStep('input')
    setNewEmail('')
    setEmailOtpDigits(['', '', '', '', '', ''])
    setEmailError('')
    setEmailOtpPreview('')
  }

  const handleSendEmailOtp = async (e) => {
    e?.preventDefault?.()
    const trimmed = newEmail.trim().toLowerCase()
    if (!trimmed || !trimmed.includes('@')) {
      setEmailError('Please provide a valid email address.')
      return
    }
    if (trimmed === user?.email?.toLowerCase()) {
      setEmailError('The new email address cannot be the same as your current email.')
      return
    }

    setEmailError('')
    setSendingEmailOtp(true)

    try {
      const res = await authApi.sendOtp({
        email: trimmed,
        name: user?.user_metadata?.name || 'User',
        purpose: 'email_verification',
      })

      if (res?.success === false) {
        setEmailError(res.error || 'Failed to dispatch verification code.')
        setSendingEmailOtp(false)
        return
      }

      setEmailDeliveryInfo(res)
      setEmailOtpPreview(res.previewCode || '')
      setEmailCountdown(res.expiresInSeconds ? Math.min(res.expiresInSeconds, 60) : 60)
      setEmailStep('otp')
      setTimeout(() => {
        emailOtpInputsRef.current[0]?.focus()
      }, 150)
    } catch (err) {
      setEmailError(err.message || 'Failed to dispatch verification code. Please try again.')
    } finally {
      setSendingEmailOtp(false)
    }
  }

  const handleResendEmailOtp = async () => {
    if (emailCountdown > 0 || sendingEmailOtp) return
    setSendingEmailOtp(true)
    setEmailError('')

    try {
      const trimmed = newEmail.trim().toLowerCase()
      const res = await authApi.sendOtp({
        email: trimmed,
        name: user?.user_metadata?.name || 'User',
        purpose: 'email_verification',
      })

      if (res?.success === false) {
        setEmailError(res.error || 'Failed to resend code.')
      } else {
        setEmailDeliveryInfo(res)
        setEmailOtpPreview(res.previewCode || '')
        setEmailCountdown(60)
      }
    } catch (err) {
      setEmailError(err.message || 'Failed to resend code.')
    } finally {
      setSendingEmailOtp(false)
    }
  }

  const handleOtpDigitChange = (index, value) => {
    const clean = value.replace(/\D/g, '')
    if (!clean && value !== '') return

    const newArr = [...emailOtpDigits]
    if (clean.length > 1) {
      const chars = clean.slice(0, 6).split('')
      chars.forEach((c, i) => {
        if (i < 6) newArr[i] = c
      })
      setEmailOtpDigits(newArr)
      const nextIdx = Math.min(chars.length, 5)
      emailOtpInputsRef.current[nextIdx]?.focus()
      return
    }

    newArr[index] = clean
    setEmailOtpDigits(newArr)

    if (clean && index < 5) {
      emailOtpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !emailOtpDigits[index] && index > 0) {
      const newArr = [...emailOtpDigits]
      newArr[index - 1] = ''
      setEmailOtpDigits(newArr)
      emailOtpInputsRef.current[index - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && index > 0) {
      emailOtpInputsRef.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      emailOtpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpPaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return
    const newArr = [...emailOtpDigits]
    pasted.split('').forEach((c, i) => {
      if (i < 6) newArr[i] = c
    })
    setEmailOtpDigits(newArr)
    const targetIdx = Math.min(pasted.length, 5)
    emailOtpInputsRef.current[targetIdx]?.focus()
  }

  const handleAutofillEmailOtp = () => {
    if (!emailOtpPreview) return
    const digits = emailOtpPreview.split('')
    setEmailOtpDigits(digits)
    emailOtpInputsRef.current[5]?.focus()
  }

  const handleVerifyAndUpdateEmail = async (e) => {
    e?.preventDefault?.()
    const fullCode = emailOtpDigits.join('')
    if (fullCode.length !== 6) {
      setEmailError('Please enter the full 6-digit verification code.')
      return
    }

    setEmailError('')
    setVerifyingEmailOtp(true)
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

      // 2. Commit email change on server (server extracts userId from authenticated session)
      await authApi.changeEmail({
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

  return (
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
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>
                      {emailDeliveryInfo.deliveryProvider === 'ethereal'
                        ? 'Real verification email dispatched to live test mailbox.'
                        : 'Code sent to your inbox. Please check your inbox and spam folder.'}
                    </span>
                  </div>
                  {emailDeliveryInfo.previewUrl && (
                    <a
                      href={emailDeliveryInfo.previewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 px-2 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-800 dark:text-emerald-200 border border-emerald-500/30 font-medium transition text-[11px] underline"
                    >
                      Open Email ↗
                    </a>
                  )}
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
                    onClick={() => setEmailStep('input')}
                    className="flex-1 sm:flex-none px-4 py-2 text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700 rounded-xl transition"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={verifyingEmailOtp || emailOtpDigits.join('').length !== 6}
                    className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white font-semibold px-5 py-2 rounded-xl transition text-xs shadow-sm shadow-blue-600/30"
                  >
                    {verifyingEmailOtp ? (
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Verify & Update</span>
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
  )
}
