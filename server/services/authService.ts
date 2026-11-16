import { dataStore } from '../db/dataStore'
import { getSupabaseClient } from '../db/supabaseClient'
import { emailService } from './emailService'
import { issueSessionToken } from './tokenService'
import { AppError, badRequest, conflict, forbidden, notFound, unauthorized } from '../utils/AppError'
import { DEMO_ACCOUNTS } from '../db/demoAccounts'

/**
 * OTP codes must never be disclosed to API consumers in production.
 * They are only echoed back when no email provider is configured (offline demo
 * mode) or when ALLOW_OTP_PREVIEW is explicitly enabled for local testing.
 */
function isOtpPreviewAllowed(provider: string): boolean {
  if (process.env.ALLOW_OTP_PREVIEW === 'true') return true
  return provider === 'simulated'
}

function assertValidEmail(email: unknown): string {
  if (typeof email !== 'string' || !email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw badRequest('Please provide a valid email address', 'INVALID_EMAIL')
  }
  return email.trim().toLowerCase()
}

export class AuthService {
  /**
   * Generates and dispatches a 6-digit email OTP for verification.
   */
  async sendOtp(
    email: string,
    name?: string,
    purpose: 'registration' | 'email_verification' | 'password_reset' = 'registration'
  ) {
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

    if (purpose === 'password_reset') {
      const isDemo = ['buyer@demo.com', 'owner@demo.com', 'admin@xproperty.com', 'admin@demo.com'].includes(normalizedEmail)
      if (!existing && !isDemo) {
        return {
          success: false,
          error: 'No registered account found with this email address. Please check your spelling or create an account.',
        }
      }
    }

    if (purpose === 'email_verification') {
      if (existing) {
        return {
          success: false,
          error: 'This email address is already linked to an existing account. Please choose a different email.',
        }
      }
    }

    const { code, expires_at } = await dataStore.createEmailOtp(normalizedEmail, purpose)

    // Attempt real email dispatch via Resend API or SMTP
    const emailResult = await emailService.sendOtpEmail(normalizedEmail, code, name || existing?.name, purpose)

    let deliveryMessage = `A 6-digit verification code has been dispatched to ${normalizedEmail}. Please check your inbox.`
    if (purpose === 'password_reset') {
      deliveryMessage = `A 6-digit password reset code has been dispatched to ${normalizedEmail}.`
    } else if (purpose === 'email_verification') {
      deliveryMessage = `A 6-digit verification code has been dispatched to your new email (${normalizedEmail}).`
    }

    if (emailResult.provider === 'ethereal') {
      deliveryMessage = `A verification email has been dispatched! You can view the live email in the test inbox below or use the verification code.`
    } else if (emailResult.provider === 'simulated') {
      deliveryMessage = `A 6-digit verification code has been generated. To receive real emails in your inbox, configure RESEND_API_KEY or SMTP in Settings.`
    }

    const previewAllowed = isOtpPreviewAllowed(emailResult.provider)

    return {
      success: true,
      message: deliveryMessage,
      deliveryProvider: emailResult.provider,
      deliveredToInbox: emailResult.provider === 'resend' || emailResult.provider === 'smtp' || emailResult.provider === 'ethereal',
      previewUrl: previewAllowed ? emailResult.previewUrl : undefined,
      expiresInSeconds: 600,
      expiresAt: expires_at,
      previewCode: previewAllowed ? code : undefined,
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
    password?: string
    verificationToken?: string
  }) {
    const { email, name, phone, role, password, verificationToken } = params
    const normalizedEmail = assertValidEmail(email)

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      throw badRequest('Please provide your full name.', 'INVALID_NAME')
    }
    if (role !== 'buyer' && role !== 'owner') {
      throw badRequest('Role must be either "buyer" or "owner".', 'INVALID_ROLE')
    }
    if (password !== undefined && (typeof password !== 'string' || password.length < 6)) {
      throw badRequest('Password must be at least 6 characters long.', 'WEAK_PASSWORD')
    }

    // Validate OTP record: must be verified, match the supplied token and be a registration code
    const otpRecord = await dataStore.getLatestOtp(normalizedEmail)
    const otpIsValid =
      !!otpRecord &&
      otpRecord.verified === true &&
      otpRecord.purpose === 'registration' &&
      !!verificationToken &&
      otpRecord.verification_token === verificationToken

    if (!otpIsValid) {
      throw badRequest('Email has not been verified with OTP yet. Please verify your email first.', 'OTP_REQUIRED')
    }

    const allProfiles = await dataStore.listProfiles()
    if (allProfiles.some((p) => p.email.toLowerCase() === normalizedEmail)) {
      throw conflict('An account with this email address already exists. Please sign in instead.', 'EMAIL_IN_USE')
    }

    const userId = `usr-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`
    const profile = await dataStore.upsertProfile({
      id: userId,
      name: name.trim(),
      email: normalizedEmail,
      phone: phone || '',
      role,
      is_active: true,
      is_verified: true,
      email_verified: true,
    })

    if (password) {
      await dataStore.setPassword(normalizedEmail, password)
      await dataStore.setPassword(userId, password)
    }

    await dataStore.consumeOtp(normalizedEmail)

    await dataStore.logAudit({
      actor_id: userId,
      actor_email: normalizedEmail,
      action: 'USER_REGISTERED_VERIFIED',
      target_type: 'user',
      target_id: userId,
      target_label: `New verified ${role} account registered: ${name.trim()}`,
      metadata: { role, phone },
    })

    return {
      success: true,
      profile: {
        id: profile.id,
        name: profile.name,
        email: profile.email,
        phone: profile.phone,
        role: profile.role,
        is_active: profile.is_active,
        created_at: profile.created_at,
      },
      message: 'Email verified and account created successfully!',
    }
  }

  /**
   * Universal Login Handler for both Production and Sandbox/Demo Environments.
   */
  async login(params: { email: string; password?: string }) {
    const { email, password } = params
    if (!email || !email.trim()) {
      throw badRequest('Email address is required', 'EMAIL_REQUIRED')
    }
    if (!password || typeof password !== 'string' || password.trim() === '') {
      throw badRequest('Password is required', 'PASSWORD_REQUIRED')
    }

    const normalizedEmail = email.trim().toLowerCase()

    // Require non-empty password verification before provisioning or looking up profile
    const isPasswordValid = await dataStore.verifyPassword(normalizedEmail, password)
    if (!isPasswordValid) {
      throw unauthorized(
        'Invalid email or password. Please try again or click "Forgot Password?".',
        'INVALID_CREDENTIALS'
      )
    }

    const profiles = await dataStore.listProfiles()
    let profile = profiles.find((p) => p.email.toLowerCase() === normalizedEmail)

    // Only the fixed demo accounts may be auto-provisioned. Arbitrary emails are
    // never granted a role, and roles are never inferred from the email address.
    if (!profile && DEMO_ACCOUNTS[normalizedEmail]) {
      const demo = DEMO_ACCOUNTS[normalizedEmail]
      profile = await dataStore.upsertProfile({
        id: demo.id,
        name: demo.name,
        email: normalizedEmail,
        phone: demo.phone,
        role: demo.role,
        is_active: true,
        is_verified: true,
        email_verified: true,
      })
    }

    if (!profile) {
      throw unauthorized(
        'Invalid email or password. Please try again or click "Forgot Password?".',
        'INVALID_CREDENTIALS'
      )
    }

    if (profile.is_active === false) {
      throw forbidden('This account has been suspended. Please contact support.', 'ACCOUNT_SUSPENDED')
    }

    // Issue a signed, expiring session token
    const token = issueSessionToken({
      id: profile.id,
      email: profile.email,
      name: profile.name,
      role: profile.role,
    })

    await dataStore.logAudit({
      actor_id: profile.id,
      actor_email: profile.email,
      action: 'USER_LOGGED_IN',
      target_type: 'user',
      target_id: profile.id,
      target_label: `User logged in: ${profile.name} (${profile.role})`,
    })

    return {
      success: true,
      token,
      user: {
        id: profile.id,
        email: profile.email,
        user_metadata: {
          name: profile.name,
          role: profile.role,
        },
      },
      profile,
    }
  }

  async getMe(userId: string) {
    if (!userId) throw badRequest('User ID is required', 'USER_ID_REQUIRED')
    const profile = await dataStore.getProfile(userId)
    if (!profile) throw notFound('User profile not found', 'PROFILE_NOT_FOUND')
    return profile
  }

  /**
   * Resets password using verified OTP token
   */
  async resetPassword(params: { email: string; newPassword: string; token: string }) {
    const { email, newPassword, token } = params
    if (!email || !newPassword || !token) {
      throw badRequest('Email, new password, and verification token are required', 'MISSING_FIELDS')
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      throw badRequest('Password must be at least 6 characters long', 'WEAK_PASSWORD')
    }

    const normalizedEmail = email.trim().toLowerCase()
    const otpRecord = await dataStore.getLatestOtp(normalizedEmail)

    if (!otpRecord || !otpRecord.verified) {
      throw badRequest(
        'Verification required. Please verify your OTP code before resetting your password.',
        'OTP_REQUIRED'
      )
    }

    if (otpRecord.verification_token !== token) {
      throw badRequest('Invalid or expired verification session token. Please request a new code.', 'INVALID_OTP_TOKEN')
    }

    if (otpRecord.purpose !== 'password_reset') {
      throw badRequest('Verification code is not designated for password reset.', 'INVALID_OTP_PURPOSE')
    }

    // Save new password (hashed at rest by the data store)
    await dataStore.setPassword(normalizedEmail, newPassword)

    const profiles = await dataStore.listProfiles()
    const profile = profiles.find(p => p.email.toLowerCase() === normalizedEmail)
    if (profile) {
      await dataStore.setPassword(profile.id, newPassword)
    }

    // Sync with Supabase client if available
    const client = getSupabaseClient()
    if (client && profile) {
      try {
        await client.auth.admin.updateUserById(profile.id, { password: newPassword })
      } catch (_) {}
    }

    // Consume OTP token
    await dataStore.consumeOtp(normalizedEmail)

    // Security audit
    await dataStore.logAudit({
      actor_id: profile?.id || 'guest',
      actor_email: normalizedEmail,
      action: 'PASSWORD_RESET_SUCCESS',
      target_type: 'user',
      target_id: profile?.id || normalizedEmail,
      target_label: `Password successfully reset for ${normalizedEmail}`,
    })

    return {
      success: true,
      message: 'Your password has been successfully reset! You can now sign in with your new credentials.',
    }
  }

  /**
   * Changes user email after verifying OTP dispatched to the new email address
   */
  async changeEmail(params: { userId: string; newEmail: string; token: string }) {
    const { userId, newEmail, token } = params
    if (!userId || !newEmail || !token) {
      throw badRequest('User ID, new email address, and verification token are required', 'MISSING_FIELDS')
    }

    const normalizedNew = assertValidEmail(newEmail)

    const profile = await dataStore.getProfile(userId)
    if (!profile) {
      throw notFound('User profile not found', 'PROFILE_NOT_FOUND')
    }

    if (profile.email.toLowerCase() === normalizedNew) {
      throw badRequest('The new email address cannot be the same as your current email', 'SAME_EMAIL')
    }

    // Verify new email is not already taken
    const allProfiles = await dataStore.listProfiles()
    const isTaken = allProfiles.some(p => p.id !== userId && p.email.toLowerCase() === normalizedNew)
    if (isTaken) {
      throw conflict('This email address is already in use by another account.', 'EMAIL_IN_USE')
    }

    // Validate OTP record for new email
    const otpRecord = await dataStore.getLatestOtp(normalizedNew)
    if (!otpRecord || !otpRecord.verified) {
      throw badRequest('Verification required. Please verify the 6-digit OTP code sent to your new email.', 'OTP_REQUIRED')
    }

    if (otpRecord.verification_token !== token) {
      throw badRequest('Invalid or expired verification session token. Please request a new code.', 'INVALID_OTP_TOKEN')
    }

    if (otpRecord.purpose !== 'email_verification') {
      throw badRequest('Verification code is not designated for email verification.', 'INVALID_OTP_PURPOSE')
    }

    // Perform the email update in store
    const updatedProfile = await dataStore.updateEmail(userId, normalizedNew)
    if (!updatedProfile) {
      throw notFound('Failed to update email address', 'PROFILE_NOT_FOUND')
    }

    // Consume OTP token
    await dataStore.consumeOtp(normalizedNew)

    // Issue a renewed signed session token
    const newToken = issueSessionToken({
      id: updatedProfile.id,
      email: updatedProfile.email,
      name: updatedProfile.name,
      role: updatedProfile.role,
    })

    return {
      success: true,
      profile: updatedProfile,
      token: newToken,
      user: {
        id: updatedProfile.id,
        email: updatedProfile.email,
        user_metadata: {
          name: updatedProfile.name,
          role: updatedProfile.role,
        },
      },
      message: `Your email address has been successfully updated to ${normalizedNew}.`,
    }
  }

  /**
   * Changes the password for a signed-in account after verifying the current password.
   * Accounts provisioned only through Supabase Auth have no local credential record,
   * which is reported with the NO_LOCAL_CREDENTIALS code so clients can fall back.
   */
  async changePassword(params: { userId: string; currentPassword: string; newPassword: string }) {
    const { userId, currentPassword, newPassword } = params

    if (!currentPassword || !newPassword) {
      throw badRequest('Current password and new password are required', 'MISSING_FIELDS')
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      throw badRequest('Password must be at least 6 characters long', 'WEAK_PASSWORD')
    }
    if (currentPassword === newPassword) {
      throw badRequest('The new password must be different from your current password', 'PASSWORD_UNCHANGED')
    }

    const profile = await dataStore.getProfile(userId)
    if (!profile) throw notFound('User profile not found', 'PROFILE_NOT_FOUND')

    const hasLocal = (await dataStore.hasPassword(userId)) || (await dataStore.hasPassword(profile.email))
    if (!hasLocal) {
      throw new AppError(
        'No local password is set for this account. Please update your password through your Supabase session.',
        400,
        'NO_LOCAL_CREDENTIALS'
      )
    }

    const isValid =
      (await dataStore.verifyPassword(userId, currentPassword)) ||
      (await dataStore.verifyPassword(profile.email, currentPassword))

    if (!isValid) {
      throw badRequest('Your current password is incorrect.', 'INVALID_CURRENT_PASSWORD')
    }

    await dataStore.setPassword(userId, newPassword)
    await dataStore.setPassword(profile.email, newPassword)

    const client = getSupabaseClient()
    if (client) {
      try {
        await client.auth.admin.updateUserById(profile.id, { password: newPassword })
      } catch (_) {}
    }

    await dataStore.logAudit({
      actor_id: profile.id,
      actor_email: profile.email,
      action: 'PASSWORD_CHANGED',
      target_type: 'user',
      target_id: profile.id,
      target_label: `Password changed for ${profile.email}`,
    })

    return { success: true, message: 'Your password has been updated successfully.' }
  }
}

export const authService = new AuthService()
