import { dataStore } from '../db/dataStore'
import { getSupabaseClient } from '../db/supabaseClient'

export class AuthService {
  /**
   * Generates and dispatches a 6-digit email OTP for verification.
   */
  async sendOtp(email: string, name?: string, purpose: 'registration' | 'email_verification' = 'registration') {
    if (!email || !email.includes('@')) {
      throw new Error('Please provide a valid email address')
    }

    const normalizedEmail = email.trim().toLowerCase()

    // Check if user is already registered and active
    const profiles = await dataStore.listProfiles()
    const existing = profiles.find(p => p.email.toLowerCase() === normalizedEmail && p.is_active)
    if (existing && purpose === 'registration') {
      // In registration, inform if email already has an active account
      return {
        success: false,
        alreadyRegistered: true,
        error: 'An account with this email address already exists. Please sign in instead.',
      }
    }

    const { code, expires_at, record } = await dataStore.createEmailOtp(normalizedEmail, purpose)

    console.log(`[Tier 2: Auth Logic] Generated OTP for ${normalizedEmail}: [${code}] (Valid for 10 min)`)

    return {
      success: true,
      message: `A 6-digit verification code has been dispatched to ${normalizedEmail}`,
      expiresInSeconds: 600,
      expiresAt: expires_at,
      previewCode: code, // Convenient demo simulation for preview iframe
    }
  }

  /**
   * Verifies the submitted OTP against the active record.
   */
  async verifyOtp(email: string, code: string) {
    if (!email || !code) {
      throw new Error('Email and verification code are required')
    }

    const result = await dataStore.verifyEmailOtp(email, code)
    return result
  }

  /**
   * Completes account registration / verification record
   */
  async finalizeRegistration(params: {
    email: string
    name: string
    phone?: string
    role: 'buyer' | 'owner'
    verificationToken?: string
  }) {
    const { email, name, phone, role, verificationToken } = params
    const normalizedEmail = email.trim().toLowerCase()

    // Validate OTP record
    const otpRecord = await dataStore.getLatestOtp(normalizedEmail)
    if (!otpRecord || !otpRecord.verified) {
      // If token matches, allow
      if (!verificationToken || verificationToken !== otpRecord?.verification_token) {
        throw new Error('Email has not been verified with OTP yet. Please verify your email first.')
      }
    }

    // Check existing or create in profile store
    const userId = `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
    const profile = await dataStore.upsertProfile({
      id: userId,
      name,
      email: normalizedEmail,
      phone: phone || '',
      role,
      is_active: true,
      is_verified: true,
      email_verified: true,
    })

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: normalizedEmail,
      action: 'USER_REGISTERED_VERIFIED',
      target_type: 'user',
      target_id: userId,
      target_label: `New verified ${role} account registered: ${name}`,
      metadata: { role, phone },
    })

    return {
      success: true,
      profile,
      message: 'Email verified and account created successfully!',
    }
  }
}

export const authService = new AuthService()
