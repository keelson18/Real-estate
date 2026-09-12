import { useState, useRef, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  Eye, 
  EyeOff, 
  Home, 
  LogIn, 
  Mail, 
  Lock, 
  Sparkles, 
  ShieldCheck, 
  Building2, 
  Star, 
  ArrowRight,
  CheckCircle2,
  Zap,
  ArrowLeft,
  KeyRound,
  RefreshCw,
  AlertCircle,
  Clock,
  Edit3
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { authApi } from '../services/api'
import ThemeToggle from '../components/ThemeToggle'

export default function Login() {
  const [mode, setMode] = useState('login') // 'login' | 'forgot-email' | 'forgot-otp' | 'forgot-password' | 'forgot-success'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')
  const [loading, setLoading] = useState(false)

  // Forgot Password State
  const [resetEmail, setResetEmail] = useState('')
  const [resetToken, setResetToken] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  // OTP State
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', ''])
  const otpInputsRef = useRef([])
  const [otpPreview, setOtpPreview] = useState(null)
  const [deliveryInfo, setDeliveryInfo] = useState(null)
  const [countdown, setCountdown] = useState(0)
  const [resending, setResending] = useState(false)

  const { signIn } = useAuth()
  const navigate = useNavigate()

  // Countdown timer effect
  useEffect(() => {
    let timer
    if (countdown > 0) {
      timer = setInterval(() => {
        setCountdown(prev => (prev <= 1 ? 0 : prev - 1))
      }, 1000)
    }
    return () => clearInterval(timer)
  }, [countdown])

  const handleSubmit = async (e) => {
    e?.preventDefault?.()
    setError('')
    setSuccessMsg('')
    setLoading(true)
    const { error: err } = await signIn(email, password)
    setLoading(false)
    if (err) {
      setError(err)
    } else {
      navigate('/dashboard')
    }
  }

  const handleQuickDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail)
    setPassword(demoPass)
    setError('')
    setSuccessMsg('')
  }

  // --- FORGOT PASSWORD FLOW HANDLERS ---

  const handleOpenForgotPassword = () => {
    setMode('forgot-email')
    setResetEmail(email || '')
    setError('')
    setSuccessMsg('')
  }

  const handleSendResetOtp = async (e) => {
    e?.preventDefault?.()
    if (!resetEmail || !resetEmail.includes('@')) {
      setError('Please provide a valid registered email address.')
      return
    }

    setLoading(true)
    setError('')
    setSuccessMsg('')

    try {
      const res = await authApi.sendOtp({
        email: resetEmail,
        purpose: 'password_reset',
      })

      if (res?.error && !res?.success) {
        setError(res.error)
        setLoading(false)
        return
      }

      setDeliveryInfo(res)
      if (res?.previewCode) {
        setOtpPreview(res.previewCode)
      }
      setCountdown(60)
      setOtpDigits(['', '', '', '', '', ''])
      setMode('forgot-otp')
      setTimeout(() => otpInputsRef.current[0]?.focus(), 150)
    } catch (err) {
      setError(err.message || 'Failed to dispatch reset code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleOtpChange = (index, value) => {
    if (value.length > 1) {
      value = value.slice(-1)
    }
    if (!/^\d*$/.test(value)) return

    const updated = [...otpDigits]
    updated[index] = value
    setOtpDigits(updated)

    if (value && index < 5) {
      otpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus()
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
    setOtpDigits(updated)
    const focusIdx = Math.min(digitsOnly.length, 5)
    otpInputsRef.current[focusIdx]?.focus()
  }

  const handleAutofillPreview = () => {
    if (!otpPreview) return
    const digits = otpPreview.split('').slice(0, 6)
    setOtpDigits(digits)
    otpInputsRef.current[5]?.focus()
  }

  const handleResendResetOtp = async () => {
    if (countdown > 0 || resending) return
    setError('')
    setResending(true)
    try {
      const res = await authApi.sendOtp({
        email: resetEmail,
        purpose: 'password_reset',
      })
      if (res?.previewCode) {
        setOtpPreview(res.previewCode)
      }
      setDeliveryInfo(res)
      setCountdown(60)
      setOtpDigits(['', '', '', '', '', ''])
      otpInputsRef.current[0]?.focus()
    } catch (err) {
      setError(err.message || 'Failed to resend code. Please try again.')
    } finally {
      setResending(false)
    }
  }

  const handleVerifyResetOtp = async (e) => {
    e?.preventDefault?.()
    const fullCode = otpDigits.join('')
    if (fullCode.length < 6) {
      setError('Please enter the complete 6-digit verification code.')
      return
    }

    setLoading(true)
    setError('')

    try {
      const res = await authApi.verifyOtp({
        email: resetEmail,
        code: fullCode,
      })

      if (!res.verified) {
        setError(res.message || 'Invalid or expired verification code.')
        return
      }

      setResetToken(res.token)
      setMode('forgot-password')
    } catch (err) {
      setError(err.message || 'Failed to verify code. Please check and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPasswordSubmit = async (e) => {
    e?.preventDefault?.()
    if (!newPassword || newPassword.length < 6) {
      setError('Password must be at least 6 characters long.')
      return
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please ensure both fields are identical.')
      return
    }

    setLoading(true)
    setError('')

    try {
      await authApi.resetPassword({
        email: resetEmail,
        newPassword,
        token: resetToken,
      })

      // Attempt automatic sign in
      const { error: signInErr } = await signIn(resetEmail, newPassword)
      if (!signInErr) {
        navigate('/dashboard')
        return
      }

      // Fallback: Show success and redirect to login form
      setEmail(resetEmail)
      setPassword('')
      setMode('login')
      setSuccessMsg('Your password has been reset successfully! You can now sign in with your new password.')
    } catch (err) {
      setError(err.message || 'Failed to reset password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col justify-between relative overflow-hidden selection:bg-blue-500 selection:text-white">
      {/* Ambient background glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/2 -right-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 left-1/3 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top bar navigation */}
      <header className="relative z-10 w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 flex items-center justify-between">
        <Link 
          to="/" 
          className="group flex items-center gap-3 transition-transform duration-200 active:scale-95"
        >
          <div className="w-10 h-10 bg-gradient-to-tr from-blue-600 to-indigo-500 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/25 group-hover:shadow-blue-500/40 transition">
            <Home className="w-5 h-5 text-white transition-transform group-hover:scale-110" />
          </div>
          <div className="flex flex-col">
            <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
              XProperty
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">
                PRO
              </span>
            </span>
            <span className="text-xs text-neutral-400">Real Estate Marketplace</span>
          </div>
        </Link>

        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-neutral-400 hover:text-white px-3 py-1.5 rounded-lg hover:bg-neutral-800/60 border border-transparent hover:border-neutral-700 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Explore Properties
          </Link>
          <div className="p-1 rounded-xl bg-neutral-900/80 border border-neutral-800 backdrop-blur-md">
            <ThemeToggle showMenu={false} />
          </div>
        </div>
      </header>

      {/* Main split grid */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-6xl mx-auto grid lg:grid-cols-12 gap-8 items-center">
          
          {/* Left Hero Showcase (Desktop) */}
          <div className="hidden lg:flex lg:col-span-6 flex-col justify-between space-y-8 pr-4">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-400 text-xs font-semibold backdrop-blur-md">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                Next-Gen Property Platform
              </div>
              <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
                Unlock premium living & verified listings.
              </h1>
              <p className="text-base text-neutral-400 leading-relaxed max-w-lg">
                Direct connections between verified homeowners, landlords, and discerning tenants with instant WhatsApp/SMS inspection dispatch.
              </p>
            </div>

            {/* Visual Glass Showcase Card */}
            <div className="relative rounded-2xl overflow-hidden border border-neutral-800/80 bg-neutral-900/60 backdrop-blur-xl p-6 shadow-2xl space-y-5 group">
              <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent z-0" />
              
              <img
                src="https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80"
                alt="Modern Architecture"
                className="absolute inset-0 w-full h-full object-cover -z-10 group-hover:scale-105 transition-transform duration-700 opacity-30"
              />

              <div className="relative z-10 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="flex -space-x-2">
                    <img className="w-8 h-8 rounded-full border-2 border-neutral-900 object-cover" src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80" alt="User" />
                    <img className="w-8 h-8 rounded-full border-2 border-neutral-900 object-cover" src="https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80" alt="User" />
                    <img className="w-8 h-8 rounded-full border-2 border-neutral-900 object-cover" src="https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=120&q=80" alt="User" />
                  </div>
                  <span className="text-xs font-semibold text-neutral-300">14,000+ Active Users</span>
                </div>
                <div className="flex items-center gap-1 bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2.5 py-1 rounded-full text-xs font-bold">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  4.9 / 5 Rating
                </div>
              </div>

              <div className="relative z-10 grid grid-cols-2 gap-3 pt-2">
                <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-3 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-blue-400 text-xs font-semibold mb-1">
                    <Building2 className="w-3.5 h-3.5" />
                    Verified Listings
                  </div>
                  <div className="text-lg font-bold text-white">4,850+</div>
                  <div className="text-[11px] text-neutral-400">Inspected by team</div>
                </div>
                <div className="bg-neutral-950/70 border border-neutral-800/80 rounded-xl p-3 backdrop-blur-md">
                  <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold mb-1">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Direct Connect
                  </div>
                  <div className="text-lg font-bold text-white">Zero Broker Fee</div>
                  <div className="text-[11px] text-neutral-400">Direct owner deal</div>
                </div>
              </div>
            </div>

            {/* Testimonial Quote */}
            <div className="flex items-center gap-3 text-xs text-neutral-400">
              <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
              <span>Instant WhatsApp view booking confirmations and 256-bit encrypted data privacy.</span>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-6 w-full max-w-md mx-auto">
            <div className="relative rounded-3xl border border-neutral-800 bg-neutral-900/90 backdrop-blur-2xl shadow-2xl p-6 sm:p-8 transition-all">
              
              {/* Success Banner */}
              {successMsg && (
                <div className="mb-6 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-sm flex items-start gap-3 animate-in fade-in duration-200">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="flex-1">{successMsg}</div>
                </div>
              )}

              {/* Error Banner */}
              {error && (
                <div className="mb-6 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start gap-3 animate-in fade-in duration-200">
                  <div className="w-2 h-2 rounded-full bg-rose-500 mt-1.5 shrink-0 animate-ping" />
                  <div className="flex-1">{error}</div>
                </div>
              )}

              {/* MODE 1: Standard Login Form */}
              {mode === 'login' && (
                <>
                  {/* Form Header */}
                  <div className="mb-6">
                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      Welcome back
                    </h2>
                    <p className="text-sm text-neutral-400 mt-1.5">
                      Sign in to manage your bookings, properties, and messages
                    </p>
                  </div>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Email Input */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                        Email Address
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                          <Mail className="w-4 h-4" />
                        </div>
                        <input
                          type="email"
                          value={email}
                          onChange={e => setEmail(e.target.value)}
                          required
                          placeholder="name@example.com"
                          className="w-full pl-10 pr-4 py-3 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                        />
                      </div>
                    </div>

                    {/* Password Input */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={handleOpenForgotPassword}
                          className="text-xs text-blue-400 hover:text-blue-300 font-medium hover:underline transition"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={e => setPassword(e.target.value)}
                          required
                          placeholder="••••••••••••"
                          className="w-full pl-10 pr-11 py-3 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
                          title={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Remember Me */}
                    <div className="flex items-center justify-between pt-1 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer text-neutral-400 hover:text-neutral-300 select-none">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={e => setRememberMe(e.target.checked)}
                          className="w-4 h-4 rounded bg-neutral-950 border-neutral-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 transition"
                        />
                        Remember my device
                      </label>
                    </div>

                    {/* Submit Action */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-50 text-white font-semibold rounded-xl transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 group text-sm min-h-[46px]"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Sign In to Account</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Quick Demo Autofill helper bar for testing convenience */}
                  <div className="mt-6 pt-5 border-t border-neutral-800/80">
                    <div className="flex items-center justify-between text-xs text-neutral-400 mb-2.5">
                      <span className="flex items-center gap-1 font-medium text-neutral-300">
                        <Zap className="w-3.5 h-3.5 text-amber-400" />
                        Demo Accounts
                      </span>
                      <span className="text-[11px] text-neutral-400">Click to fill & sign in</span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickDemo('buyer@demo.com', 'password123')}
                        className="px-2 py-1.5 text-xs font-medium bg-neutral-800/60 hover:bg-neutral-800 border border-neutral-700/60 hover:border-neutral-600 text-neutral-300 rounded-lg text-center transition flex flex-col items-center justify-center group"
                      >
                        <span className="font-semibold text-white">Buyer</span>
                        <span className="text-[10px] text-blue-400">Demo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickDemo('owner@demo.com', 'password123')}
                        className="px-2 py-1.5 text-xs font-medium bg-neutral-800/60 hover:bg-neutral-800 border border-neutral-700/60 hover:border-neutral-600 text-neutral-300 rounded-lg text-center transition flex flex-col items-center justify-center group"
                      >
                        <span className="font-semibold text-white">Owner</span>
                        <span className="text-[10px] text-emerald-400">Demo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickDemo('admin@xproperty.com', 'password123')}
                        className="px-2 py-1.5 text-xs font-medium bg-neutral-800/60 hover:bg-neutral-800 border border-neutral-700/60 hover:border-neutral-600 text-neutral-300 rounded-lg text-center transition flex flex-col items-center justify-center group"
                      >
                        <span className="font-semibold text-white">Admin</span>
                        <span className="text-[10px] text-purple-400">Demo</span>
                      </button>
                    </div>
                  </div>

                  {/* Footer switch */}
                  <div className="mt-6 text-center text-xs text-neutral-400">
                    New to XProperty?{' '}
                    <Link 
                      to="/register" 
                      className="text-blue-400 font-semibold hover:text-blue-300 hover:underline transition"
                    >
                      Create an account
                    </Link>
                  </div>
                </>
              )}

              {/* MODE 2: Forgot Password - Step 1: Request OTP */}
              {mode === 'forgot-email' && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login')
                      setError('')
                      setSuccessMsg('')
                    }}
                    className="inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white mb-4 transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back to Sign In
                  </button>

                  <div className="mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
                      <KeyRound className="w-5 h-5" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      Reset Password
                    </h2>
                    <p className="text-sm text-neutral-400 mt-1.5">
                      Enter your account email address and we'll dispatch a 6-digit verification code to reset your password.
                    </p>
                  </div>

                  <form onSubmit={handleSendResetOtp} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                        Registered Email Address
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                          <Mail className="w-4 h-4" />
                        </div>
                        <input
                          type="email"
                          value={resetEmail}
                          onChange={e => setResetEmail(e.target.value)}
                          required
                          placeholder="name@example.com"
                          className="w-full pl-10 pr-4 py-3 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-50 text-white font-semibold rounded-xl transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 group text-sm min-h-[46px]"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <span>Send Verification Code</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

              {/* MODE 3: Forgot Password - Step 2: Verify 6-digit OTP */}
              {mode === 'forgot-otp' && (
                <div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot-email')
                      setError('')
                    }}
                    className="inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-white mb-3 transition"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Change Email Address
                  </button>

                  <div className="mb-5">
                    <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      Enter Verification Code
                    </h2>
                    <div className="flex items-center gap-1.5 text-xs text-neutral-400 mt-1">
                      <span>Dispatched to</span>
                      <strong className="text-white font-medium">{resetEmail}</strong>
                      <button
                        type="button"
                        onClick={() => setMode('forgot-email')}
                        className="text-blue-400 hover:text-blue-300 p-0.5 rounded transition"
                        title="Edit email"
                      >
                        <Edit3 className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Delivery banner */}
                    {deliveryInfo?.deliveredToInbox ? (
                      <div className="mt-3 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span>Reset code sent to your inbox. Check your inbox and spam folder.</span>
                      </div>
                    ) : (
                      <div className="mt-3 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-neutral-300 text-xs flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>A 6-digit password reset code has been dispatched.</span>
                      </div>
                    )}
                  </div>

                  <form onSubmit={handleVerifyResetOtp} className="space-y-5">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2.5 text-center">
                        6-Digit Verification Code
                      </label>
                      <div className="flex items-center justify-center gap-2 sm:gap-2.5" onPaste={handleOtpPaste}>
                        {otpDigits.map((digit, idx) => (
                          <input
                            key={idx}
                            ref={el => (otpInputsRef.current[idx] = el)}
                            type="text"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            maxLength={1}
                            value={digit}
                            onChange={e => handleOtpChange(idx, e.target.value)}
                            onKeyDown={e => handleOtpKeyDown(idx, e)}
                            className={`w-11 h-12 text-center text-xl font-bold rounded-xl bg-neutral-950 text-white border transition-all focus:outline-none focus:scale-105 ${
                              digit 
                                ? 'border-blue-500 shadow-md shadow-blue-500/20 bg-blue-950/20' 
                                : 'border-neutral-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Preview / Sandbox Demo Helper Card */}
                    {otpPreview && (
                      <div className="p-3 rounded-xl bg-gradient-to-r from-amber-500/10 via-blue-500/10 to-indigo-500/10 border border-amber-500/30 flex items-center justify-between text-xs backdrop-blur-md">
                        <div className="flex items-center gap-2">
                          <Zap className="w-4 h-4 text-amber-400 shrink-0" />
                          <div>
                            <span className="text-neutral-300 font-medium">Demo Code: </span>
                            <span className="font-mono font-bold text-amber-300 tracking-wider text-sm px-1.5 py-0.5 rounded bg-neutral-900 border border-amber-500/30">
                              {otpPreview}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleAutofillPreview}
                          className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold border border-amber-500/30 transition text-[11px] active:scale-95"
                        >
                          Autofill
                        </button>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={loading || otpDigits.join('').length < 6}
                      className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-50 text-white font-semibold rounded-xl transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 group text-sm min-h-[46px]"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" />
                          <span>Verify Code</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Resend OTP Bar */}
                  <div className="mt-4 pt-3 flex items-center justify-between text-xs text-neutral-400 border-t border-neutral-800">
                    <span>Didn't receive the code?</span>
                    {countdown > 0 ? (
                      <span className="font-medium text-neutral-400 flex items-center gap-1">
                        Resend in <strong className="text-blue-400 font-mono">{countdown}s</strong>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendResetOtp}
                        disabled={resending}
                        className="text-blue-400 hover:text-blue-300 font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${resending ? 'animate-spin' : ''}`} />
                        {resending ? 'Sending...' : 'Resend Code'}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* MODE 4: Forgot Password - Step 3: Set New Password */}
              {mode === 'forgot-password' && (
                <div>
                  <div className="mb-6">
                    <div className="w-10 h-10 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-3">
                      <Lock className="w-5 h-5" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight text-white">
                      Create New Password
                    </h2>
                    <p className="text-sm text-neutral-400 mt-1.5">
                      Your identity has been verified. Choose a strong new password for <strong className="text-white">{resetEmail}</strong>.
                    </p>
                  </div>

                  <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
                    {/* New Password */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                        New Password
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={e => setNewPassword(e.target.value)}
                          required
                          minLength={6}
                          placeholder="Minimum 6 characters"
                          className="w-full pl-10 pr-11 py-3 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
                        >
                          {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    {/* Confirm Password */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                        Confirm New Password
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showConfirmPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={e => setConfirmPassword(e.target.value)}
                          required
                          minLength={6}
                          placeholder="Re-enter new password"
                          className="w-full pl-10 pr-11 py-3 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
                        >
                          {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading || !newPassword || newPassword.length < 6 || newPassword !== confirmPassword}
                      className="w-full mt-2 py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-50 text-white font-semibold rounded-xl transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 group text-sm min-h-[46px]"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Reset Password & Sign In</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>
                </div>
              )}

            </div>

            {/* Bottom Security Note */}
            <div className="flex items-center justify-center gap-2 mt-4 text-[11px] text-neutral-400">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Protected by Supabase Auth with 256-bit SSL encryption</span>
            </div>
          </div>

        </div>
      </main>

      {/* Subtle bottom footer */}
      <footer className="relative z-10 w-full max-w-7xl 2xl:max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-4 text-center text-[11px] text-neutral-400">
        © {new Date().getFullYear()} XProperty Inc. All rights reserved.
      </footer>
    </div>
  )
}

