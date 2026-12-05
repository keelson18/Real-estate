import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { 
  Eye, 
  EyeOff, 
  Home, 
  User, 
  Mail, 
  Phone, 
  Lock, 
  Building2, 
  KeyRound, 
  ShieldCheck, 
  Sparkles, 
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Edit3,
  AlertCircle
} from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import ThemeToggle from '../components/ThemeToggle'

function getEmailRequestErrorMessage(error, fallback) {
  const message = typeof error?.message === 'string' ? error.message : ''
  const code = typeof error?.code === 'string' ? error.code : ''

  if (error?.status === 429 || /rate.?limit|too many requests/i.test(`${message} ${code}`)) {
    return 'Too many verification emails have been requested recently. Please wait before trying again. If this keeps happening, contact support.'
  }

  return message || fallback
}

export default function Register() {
  const [step, setStep] = useState('form') // 'form' | 'otp' | 'success'
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    role: 'buyer',
  })
  const [agreeTerms, setAgreeTerms] = useState(true)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  
  // OTP state
  const [otpDigits, setOtpDigits] = useState(['', '', '', '', '', ''])
  const [deliveryInfo, setDeliveryInfo] = useState(null)
  const [countdown, setCountdown] = useState(60)
  const otpInputsRef = useRef([])

  const { refreshProfile } = useAuth()
  const navigate = useNavigate()

  // Countdown timer for OTP resend
  useEffect(() => {
    let timer = null
    if (step === 'otp' && countdown > 0) {
      timer = setInterval(() => {
        setCountdown(prev => (prev > 0 ? prev - 1 : 0))
      }, 1000)
    }
    return () => {
      if (timer) clearInterval(timer)
    }
  }, [step, countdown])

  // Focus first OTP box when entering OTP step
  useEffect(() => {
    if (step === 'otp') {
      setTimeout(() => {
        otpInputsRef.current[0]?.focus()
      }, 150)
    }
  }, [step])

  const calculatePasswordStrength = (pass) => {
    if (!pass) return { score: 0, label: '', color: 'bg-neutral-800' }
    let score = 0
    if (pass.length >= 6) score += 1
    if (pass.length >= 9) score += 1
    if (/[A-Z]/.test(pass) && /[0-9]/.test(pass)) score += 1
    if (/[^A-Za-z0-9]/.test(pass)) score += 1

    if (score === 1) return { score: 1, label: 'Weak (min 6 chars)', color: 'bg-rose-500' }
    if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' }
    if (score === 3) return { score: 3, label: 'Strong', color: 'bg-blue-500' }
    return { score: 4, label: 'Excellent', color: 'bg-emerald-500' }
  }

  const passStrength = calculatePasswordStrength(form.password)
  const passwordsMatch = Boolean(form.password && form.confirmPassword && form.password === form.confirmPassword)
  const passwordsMismatch = Boolean(form.confirmPassword && form.password !== form.confirmPassword)

  // Step 1: Submit Form -> Send Email OTP
  const handleInitiateRegistration = async (e) => {
    e.preventDefault()
    setError('')
    
    if (!form.name.trim()) {
      setError('Please enter your full name')
      return
    }
    if (!form.email.trim() || !form.email.includes('@')) {
      setError('Please enter a valid email address')
      return
    }
    if (form.password !== form.confirmPassword) { 
      setError('Passwords do not match')
      return 
    }
    if (form.password.length < 6) { 
      setError('Password must be at least 6 characters')
      return 
    }
    if (!agreeTerms) {
      setError('Please accept the Terms of Service to continue')
      return
    }

    setLoading(true)
    try {
      if (!supabase?.auth) throw new Error('Supabase authentication is not configured.')
      const { error: signupError } = await supabase.auth.signUp({
        email: form.email.trim().toLowerCase(),
        password: form.password,
        options: { data: { name: form.name.trim(), phone: form.phone, role: form.role } },
      })
      if (signupError) throw signupError
      setDeliveryInfo({ requestAccepted: true })

      setCountdown(60)
      setOtpDigits(['', '', '', '', '', ''])
      setStep('otp')
    } catch (err) {
      setError(getEmailRequestErrorMessage(err, 'Could not start signup. Please try again.'))
    } finally {
      setLoading(false)
    }
  }

  // Handle OTP Digit Input
  const handleOtpChange = (index, value) => {
    const cleaned = value.replace(/\D/g, '').slice(-1)
    const newDigits = [...otpDigits]
    newDigits[index] = cleaned
    setOtpDigits(newDigits)
    setError('')

    // Auto move to next input if filled
    if (cleaned && index < 5) {
      otpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus()
    } else if (e.key === 'ArrowLeft' && index > 0) {
      otpInputsRef.current[index - 1]?.focus()
    } else if (e.key === 'ArrowRight' && index < 5) {
      otpInputsRef.current[index + 1]?.focus()
    }
  }

  const handleOtpPaste = (e) => {
    e.preventDefault()
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6)
    if (!pasted) return

    const newDigits = [...otpDigits]
    for (let i = 0; i < pasted.length && i < 6; i++) {
      newDigits[i] = pasted[i]
    }
    setOtpDigits(newDigits)
    setError('')

    const focusIndex = Math.min(pasted.length, 5)
    otpInputsRef.current[focusIndex]?.focus()
  }

  // Resend OTP
  const handleResendOtp = async () => {
    if (countdown > 0 || resending) return
    setError('')
    setResending(true)
    try {
      if (!supabase?.auth) throw new Error('Supabase authentication is not configured.')
      const { error } = await supabase.auth.resend({ type: 'signup', email: form.email.trim().toLowerCase() })
      if (error) throw error
      setDeliveryInfo({ requestAccepted: true })
      setCountdown(60)
      setOtpDigits(['', '', '', '', '', ''])
      otpInputsRef.current[0]?.focus()
    } catch (err) {
      setError(getEmailRequestErrorMessage(err, 'Could not resend the verification code. Please try again.'))
    } finally {
      setResending(false)
    }
  }

  // Step 2: Verify OTP & Finalize Registration
  const handleVerifyAndComplete = async (e) => {
    e?.preventDefault?.()
    const fullCode = otpDigits.join('')
    if (fullCode.length < 6) {
      setError('Please enter the complete 6-digit verification code')
      return
    }

    setLoading(true)
    setError('')

    try {
      if (!supabase?.auth) throw new Error('Supabase authentication is not configured.')
      const { data, error } = await supabase.auth.verifyOtp({
        email: form.email.trim().toLowerCase(),
        token: fullCode,
        type: 'signup',
      })
      if (error) throw error
      if (!data?.user) throw new Error('Did not return a verified account.')
      await refreshProfile()

      setStep('success')
    } catch (err) {
      setError(err.message || 'Verification failed. Please check the code and try again.')
    } finally {
      setLoading(false)
    }
  }

  const update = (field, value) => setForm(f => ({ ...f, [field]: value }))

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 flex flex-col justify-between relative overflow-hidden selection:bg-blue-500 selection:text-white">
      {/* Ambient background glows */}
      <div className="absolute -top-40 -left-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 -right-40 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 left-1/4 w-96 h-96 bg-sky-500/10 rounded-full blur-3xl pointer-events-none" />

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
          <div className="hidden lg:flex lg:col-span-5 flex-col justify-between space-y-6 pr-2">
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-500/10 border border-blue-500/25 text-blue-400 text-xs font-semibold backdrop-blur-md">
                <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                Verified & Secure Registration
              </div>
              <h1 className="text-4xl xl:text-5xl font-extrabold tracking-tight text-white leading-[1.15]">
                {step === 'otp' 
                  ? 'Verify your identity in seconds.' 
                  : step === 'success'
                  ? 'Welcome aboard XProperty.'
                  : 'Your gateway to seamless real estate.'}
              </h1>
              <p className="text-sm text-neutral-400 leading-relaxed">
                {step === 'otp'
                  ? 'We protect buyers and property owners by validating email credentials through cryptographically safe one-time verification tokens.'
                  : 'Direct connections between verified homeowners, landlords, and discerning tenants with instant inspection bookings.'}
              </p>
            </div>

            {/* Dynamic Perks based on selected role */}
            <div className="bg-neutral-900/70 border border-neutral-800/80 rounded-2xl p-5 backdrop-blur-xl space-y-4 shadow-xl">
              <div className="text-xs font-bold uppercase tracking-wider text-neutral-400 flex items-center justify-between">
                <span>Included with your {form.role === 'owner' ? 'Owner / Landlord' : form.role === 'agent' ? 'Agent' : form.role === 'renter' ? 'Renter' : 'Buyer'} account</span>
                <span className="text-blue-400 font-semibold">100% Free</span>
              </div>

              <div className="space-y-3">
                {form.role === 'buyer' || form.role === 'renter' ? (
                  <>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5 text-blue-400">
                        <KeyRound className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">Instant Viewing Schedule</div>
                        <div className="text-[11px] text-neutral-400">Book in-person or virtual property tours with 1 click.</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5 text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">Verified Ownership Guarantee</div>
                        <div className="text-[11px] text-neutral-400">All properties pass title & identity verification.</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center shrink-0 mt-0.5 text-indigo-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">Direct Landlord Chat & Alerts</div>
                        <div className="text-[11px] text-neutral-400">Receive instant SMS and WhatsApp message alerts.</div>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-blue-500/10 border border-blue-500/30 flex items-center justify-center shrink-0 mt-0.5 text-blue-400">
                        <Building2 className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">Zero Broker Commission</div>
                        <div className="text-[11px] text-neutral-400">List and keep 100% of your rental and sale proceeds.</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shrink-0 mt-0.5 text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">Pre-Screened Tenant Inquiries</div>
                        <div className="text-[11px] text-neutral-400">Receive vetted buyer contacts with automated phone dispatch.</div>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <div className="w-6 h-6 rounded-lg bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 mt-0.5 text-amber-400">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">Smart Property Analytics</div>
                        <div className="text-[11px] text-neutral-400">Track page impressions, inquiry rates, and viewer requests.</div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Bottom Security Note */}
            <div className="flex items-center gap-2 text-xs text-neutral-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Compliant with modern data privacy and encrypted OTP storage.</span>
            </div>
          </div>

          {/* Right Form Card */}
          <div className="lg:col-span-7 w-full max-w-lg mx-auto">
            <div className="relative rounded-3xl border border-neutral-800 bg-neutral-900/90 backdrop-blur-2xl shadow-2xl p-6 sm:p-8 transition-all">
              
              {/* STEP 1: Registration Details Form */}
              {step === 'form' && (
                <>
                  {/* Form Header */}
                  <div className="mb-5">
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                        Create an account
                      </h2>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-neutral-800 border border-neutral-700 text-neutral-300">
                        Step 1 of 2
                      </span>
                    </div>
                    <p className="text-sm text-neutral-400">
                      Start browsing listings or publishing properties in minutes
                    </p>
                  </div>

                  {/* Error Banner */}
                  {error && (
                    <div className="mb-5 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start gap-3 animate-in fade-in duration-200">
                      <div className="w-2 h-2 rounded-full bg-rose-500 mt-1.5 shrink-0 animate-ping" />
                      <div className="flex-1">{error}</div>
                    </div>
                  )}

                  {/* Register Form */}
                  <form onSubmit={handleInitiateRegistration} className="space-y-4">
                    
                    {/* Catchy Role Selector */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-2">
                        I am joining as a
                      </label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => update('role', 'buyer')}
                          className={`relative p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between ${
                            form.role === 'buyer'
                              ? 'border-blue-500 bg-blue-500/10 text-white shadow-md shadow-blue-500/10'
                              : 'border-neutral-800 bg-neutral-950/50 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <div className={`p-2 rounded-xl ${form.role === 'buyer' ? 'bg-blue-500 text-white' : 'bg-neutral-800 text-neutral-400'}`}>
                              <KeyRound className="w-4 h-4" />
                            </div>
                            {form.role === 'buyer' && (
                              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-white">Buyer</div>
                            <div className="text-[11px] text-neutral-400 mt-0.5">Find a home to buy</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => update('role', 'renter')}
                          className={`relative p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between ${
                            form.role === 'renter'
                              ? 'border-blue-500 bg-blue-500/10 text-white shadow-md shadow-blue-500/10'
                              : 'border-neutral-800 bg-neutral-950/50 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <div className={`p-2 rounded-xl ${form.role === 'renter' ? 'bg-blue-500 text-white' : 'bg-neutral-800 text-neutral-400'}`}>
                              <KeyRound className="w-4 h-4" />
                            </div>
                            {form.role === 'renter' && (
                              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-white">Renter</div>
                            <div className="text-[11px] text-neutral-400 mt-0.5">Find a home to rent</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => update('role', 'owner')}
                          className={`relative p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between ${
                            form.role === 'owner'
                              ? 'border-blue-500 bg-blue-500/10 text-white shadow-md shadow-blue-500/10'
                              : 'border-neutral-800 bg-neutral-950/50 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <div className={`p-2 rounded-xl ${form.role === 'owner' ? 'bg-blue-500 text-white' : 'bg-neutral-800 text-neutral-400'}`}>
                              <Building2 className="w-4 h-4" />
                            </div>
                            {form.role === 'owner' && (
                              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-white">Property Owner</div>
                            <div className="text-[11px] text-neutral-400 mt-0.5">List & manage units</div>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => update('role', 'agent')}
                          className={`relative p-3 rounded-2xl border-2 text-left transition flex flex-col justify-between ${
                            form.role === 'agent'
                              ? 'border-blue-500 bg-blue-500/10 text-white shadow-md shadow-blue-500/10'
                              : 'border-neutral-800 bg-neutral-950/50 text-neutral-400 hover:border-neutral-700 hover:text-neutral-300'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <div className={`p-2 rounded-xl ${form.role === 'agent' ? 'bg-blue-500 text-white' : 'bg-neutral-800 text-neutral-400'}`}>
                              <Building2 className="w-4 h-4" />
                            </div>
                            {form.role === 'agent' && (
                              <div className="w-2 h-2 rounded-full bg-blue-400 animate-pulse" />
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-white">Agent</div>
                            <div className="text-[11px] text-neutral-400 mt-0.5">Manage client listings</div>
                          </div>
                        </button>
                      </div>
                    </div>

                    {/* Name and Phone 2-Col on larger screens */}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                          Full Name
                        </label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                            <User className="w-4 h-4" />
                          </div>
                          <input
                            type="text"
                            value={form.name}
                            onChange={e => update('name', e.target.value)}
                            required
                            placeholder="Sarah Connor"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                          Phone Number
                        </label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                            <Phone className="w-4 h-4" />
                          </div>
                          <input
                            type="tel"
                            value={form.phone}
                            onChange={e => update('phone', e.target.value)}
                            required
                            placeholder="+233 24 123 4567"
                            className="w-full pl-10 pr-3.5 py-2.5 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Email */}
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                        Email Address <span className="text-blue-400 font-normal">(will be verified with OTP)</span>
                      </label>
                      <div className="relative group">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                          <Mail className="w-4 h-4" />
                        </div>
                        <input
                          type="email"
                          value={form.email}
                          onChange={e => update('email', e.target.value)}
                          required
                          placeholder="sarah@example.com"
                          className="w-full pl-10 pr-4 py-2.5 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                        />
                      </div>
                    </div>

                    {/* Password & Confirm Password */}
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-1.5">
                          Password
                        </label>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                            <Lock className="w-4 h-4" />
                          </div>
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={form.password}
                            onChange={e => update('password', e.target.value)}
                            required
                            placeholder="Min 6 characters"
                            className="w-full pl-10 pr-10 py-2.5 bg-neutral-950/70 text-white placeholder-neutral-500 border border-neutral-800 rounded-xl focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
                            title={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-300">
                            Confirm Password
                          </label>
                          {passwordsMatch && (
                            <span className="text-[10px] text-emerald-400 font-semibold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" /> Match
                            </span>
                          )}
                          {passwordsMismatch && (
                            <span className="text-[10px] text-rose-400 font-semibold flex items-center gap-1">
                              <XCircle className="w-3 h-3" /> Differs
                            </span>
                          )}
                        </div>
                        <div className="relative group">
                          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-neutral-500 group-focus-within:text-blue-400 transition-colors">
                            <Lock className="w-4 h-4" />
                          </div>
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={form.confirmPassword}
                            onChange={e => update('confirmPassword', e.target.value)}
                            required
                            placeholder="Re-type password"
                            className={`w-full pl-10 pr-10 py-2.5 bg-neutral-950/70 text-white placeholder-neutral-500 border rounded-xl focus:outline-none focus:ring-2 transition text-sm ${
                              passwordsMismatch 
                                ? 'border-rose-500/60 focus:border-rose-500 focus:ring-rose-500/20' 
                                : passwordsMatch
                                ? 'border-emerald-500/60 focus:border-emerald-500 focus:ring-emerald-500/20'
                                : 'border-neutral-800 focus:border-blue-500 focus:ring-blue-500/20'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                            className="absolute inset-y-0 right-0 pr-3 flex items-center text-neutral-500 hover:text-neutral-300 transition-colors"
                            title={showConfirmPassword ? 'Hide password' : 'Show password'}
                          >
                            {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Password Strength Indicator */}
                    {form.password && (
                      <div className="pt-1 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-neutral-400">Password Strength:</span>
                          <span className={`font-semibold ${passStrength.score >= 3 ? 'text-emerald-400' : passStrength.score === 2 ? 'text-amber-400' : 'text-rose-400'}`}>
                            {passStrength.label}
                          </span>
                        </div>
                        <div className="grid grid-cols-4 gap-1 h-1.5">
                          {[1, 2, 3, 4].map(idx => (
                            <div 
                              key={idx} 
                              className={`rounded-full transition-all duration-300 ${
                                idx <= passStrength.score ? passStrength.color : 'bg-neutral-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Terms agreement */}
                    <div className="pt-1">
                      <label className="flex items-start gap-2.5 cursor-pointer text-xs text-neutral-400 hover:text-neutral-300 select-none">
                        <input
                          type="checkbox"
                          checked={agreeTerms}
                          onChange={e => setAgreeTerms(e.target.checked)}
                          className="w-4 h-4 mt-0.5 rounded bg-neutral-950 border-neutral-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 transition"
                        />
                        <span>
                          I agree to the{' '}
                          <span className="text-blue-400 hover:underline">Terms of Service</span> and{' '}
                          <span className="text-blue-400 hover:underline">Privacy Policy</span>.
                        </span>
                      </label>
                    </div>

                    {/* Submit Action */}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full mt-3 py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99] disabled:opacity-50 text-white font-semibold rounded-xl transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 group text-sm min-h-[46px]"
                    >
                      {loading ? (
                        <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      ) : (
                        <>
                          <Mail className="w-4 h-4" />
                          <span>Verify Email with OTP</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Footer switch */}
                  <div className="mt-5 pt-4 border-t border-neutral-800/80 text-center text-xs text-neutral-400">
                    Already registered with XProperty?{' '}
                    <Link 
                      to="/login" 
                      className="text-blue-400 font-semibold hover:text-blue-300 hover:underline transition"
                    >
                      Sign in here
                    </Link>
                  </div>
                </>
              )}

              {/* STEP 2: Modern 6-Digit Email OTP Verification Screen */}
              {step === 'otp' && (
                <div className="space-y-6 animate-in fade-in duration-300">
                  {/* OTP Header */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <button
                        type="button"
                        onClick={() => {
                          setStep('form')
                          setError('')
                        }}
                        className="inline-flex items-center gap-1.5 text-xs text-neutral-400 hover:text-white transition"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                        Back to details
                      </button>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400">
                        Step 2 of 2
                      </span>
                    </div>

                    <div className="w-12 h-12 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/25 mb-4">
                      <Mail className="w-6 h-6 text-white" />
                    </div>

                    <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                      Check your email
                    </h2>
                    
                    <div className="flex items-center gap-2 mt-2">
                      <p className="text-sm text-neutral-400">
                        Verification email requested for <strong className="text-neutral-200">{form.email}</strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => setStep('form')}
                        className="text-blue-400 hover:text-blue-300 p-1 rounded hover:bg-neutral-800 transition"
                        title="Change email"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* Delivery Status Banner */}
                    {deliveryInfo?.requestAccepted ? (
                      <div className="mt-3 p-3 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-200 text-xs flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          <AlertCircle className="w-4 h-4 text-blue-400 shrink-0" />
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 p-3 rounded-xl bg-blue-500/10 border border-blue-500/20 text-neutral-300 text-xs flex items-center gap-2.5">
                        <AlertCircle className="w-4 h-4 text-blue-400 shrink-0" />
                        <span>Use the 6-digit verification code below to verify your email and activate your account instantly.</span>
                      </div>
                    )}
                  </div>

                  {/* Error Banner */}
                  {error && (
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-sm flex items-start gap-3 animate-in fade-in duration-200">
                      <div className="w-2 h-2 rounded-full bg-rose-500 mt-1.5 shrink-0 animate-ping" />
                      <div className="flex-1">{error}</div>
                    </div>
                  )}

                  {/* Interactive 6-Digit OTP Boxes */}
                  <form onSubmit={handleVerifyAndComplete} className="space-y-6">
                    <div>
                      <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-3 text-center">
                        Enter 6-Digit Verification Code
                      </label>
                      
                      <div className="flex items-center justify-center gap-2 sm:gap-3" onPaste={handleOtpPaste}>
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
                            className={`w-11 h-13 sm:w-13 sm:h-15 text-center text-xl sm:text-2xl font-bold rounded-2xl bg-neutral-950 text-white border transition-all focus:outline-none focus:scale-105 ${
                              digit 
                                ? 'border-blue-500 shadow-md shadow-blue-500/20 bg-blue-950/20' 
                                : 'border-neutral-800 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30'
                            }`}
                          />
                        ))}
                      </div>
                    </div>


                    {/* Submit Verification Button */}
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
                          <span>Verify & Create Account</span>
                          <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                        </>
                      )}
                    </button>
                  </form>

                  {/* Resend OTP Bar */}
                  <div className="pt-2 flex items-center justify-between text-xs text-neutral-400 border-t border-neutral-800">
                    <span>Didn't receive the email?</span>
                    {countdown > 0 ? (
                      <span className="font-medium text-neutral-400 flex items-center gap-1">
                        Resend in <strong className="text-blue-400 font-mono">{countdown}s</strong>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={handleResendOtp}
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

              {/* STEP 3: Success Celebration & Direct Landing */}
              {step === 'success' && (
                <div className="text-center py-6 space-y-5 animate-in zoom-in-95 duration-300">
                  <div className="w-16 h-16 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-3xl flex items-center justify-center mx-auto shadow-xl shadow-emerald-500/25">
                    <CheckCircle2 className="w-9 h-9 text-white" />
                  </div>

                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/30">
                      Email Verified
                    </span>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-3">
                      Welcome to XProperty!
                    </h2>
                    <p className="text-sm text-neutral-400 mt-2 max-w-sm mx-auto">
                      Your email <strong className="text-neutral-200">{form.email}</strong> has been successfully verified. Your account is ready!
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-neutral-950/70 border border-neutral-800 text-left space-y-2 text-xs">
                    <div className="flex items-center justify-between text-neutral-300">
                      <span>Account Name:</span>
                      <span className="font-semibold text-white">{form.name}</span>
                    </div>
                    <div className="flex items-center justify-between text-neutral-300">
                      <span>Account Type:</span>
                      <span className="font-semibold text-blue-400">
                        {form.role === 'owner' ? 'Property Owner / Seller'
                          : form.role === 'agent' ? 'Agent'
                          : form.role === 'renter' ? 'Renter / Tenant'
                          : 'Buyer'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-neutral-300">
                      <span>Status:</span>
                      <span className="font-semibold text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verified User
                      </span>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <button
                      type="button"
                      onClick={() => navigate('/dashboard')}
                      className="w-full py-3.5 px-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 active:scale-[0.99] text-white font-semibold rounded-xl transition shadow-lg shadow-blue-600/30 flex items-center justify-center gap-2 group text-sm min-h-[46px]"
                    >
                      <span>Go to My Dashboard</span>
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </button>
                    
                    <button
                      type="button"
                      onClick={() => navigate('/')}
                      className="w-full py-2.5 px-4 text-xs font-medium text-neutral-400 hover:text-white rounded-xl hover:bg-neutral-800/60 transition"
                    >
                      Browse Available Properties
                    </button>
                  </div>
                </div>
              )}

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
