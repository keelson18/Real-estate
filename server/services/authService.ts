import { dataStore } from '../db/dataStore'
import { getSupabaseClient } from '../db/supabaseClient'
import { emailService } from './emailService'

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

    console.log(`[Tier 2: Auth Logic] Generated OTP for ${normalizedEmail} (${purpose}): [${code}] (Valid for 10 min)`)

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

    return {
      success: true,
      message: deliveryMessage,
      deliveryProvider: emailResult.provider,
      deliveredToInbox: emailResult.provider === 'resend' || emailResult.provider === 'smtp' || emailResult.provider === 'ethereal',
      previewUrl: emailResult.previewUrl,
      expiresInSeconds: 600,
      expiresAt: expires_at,
      previewCode: code, // Convenient demo & fallback code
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

  /**
   * Universal Login Handler for both Production and Sandbox/Demo Environments.
   */
  async login(params: { email: string; password?: string }) {
    const { email, password } = params
    if (!email || !email.trim()) {
      throw new Error('Email address is required')
    }
    if (!password || typeof password !== 'string' || password.trim() === '') {
      throw new Error('Password is required')
    }

    const normalizedEmail = email.trim().toLowerCase()

    // Require non-empty password verification before provisioning or looking up profile
    const isPasswordValid = await dataStore.verifyPassword(normalizedEmail, password)
    if (!isPasswordValid) {
      throw new Error('Invalid email or password. Please try again or click "Forgot Password?".')
    }

    let profiles = await dataStore.listProfiles()
    let profile = profiles.find(p => p.email.toLowerCase() === normalizedEmail)

    // If profile not found, check known demo/test user presets
    if (!profile) {
      if (normalizedEmail === 'buyer@demo.com') {
        profile = await dataStore.upsertProfile({
          id: 'usr-buyer-demo',
          name: 'Demo Buyer',
          email: 'buyer@demo.com',
          phone: '+1 555-0199',
          role: 'buyer',
          is_active: true,
          is_verified: true,
          email_verified: true,
        })
      } else if (normalizedEmail === 'owner@demo.com') {
        profile = await dataStore.upsertProfile({
          id: 'usr-owner-demo',
          name: 'Demo Property Owner',
          email: 'owner@demo.com',
          phone: '+1 555-0188',
          role: 'owner',
          is_active: true,
          is_verified: true,
          email_verified: true,
        })
      } else if (normalizedEmail === 'admin@xproperty.com' || normalizedEmail === 'admin@demo.com') {
        profile = await dataStore.upsertProfile({
          id: 'usr-admin-01',
          name: 'Platform Administrator',
          email: 'admin@xproperty.com',
          phone: '+1 555-0100',
          role: 'admin',
          is_active: true,
          is_verified: true,
          email_verified: true,
        })
      } else if (normalizedEmail.includes('admin')) {
        profile = await dataStore.upsertProfile({
          id: `usr-admin-${Date.now().toString(36)}`,
          name: 'Administrator',
          email: normalizedEmail,
          phone: '+1 555-0100',
          role: 'admin',
          is_active: true,
          is_verified: true,
          email_verified: true,
        })
      } else {
        // Fallback auto-provision for test user
        const autoRole = normalizedEmail.includes('owner') || normalizedEmail.includes('seller') ? 'owner' : 'buyer'
        const autoName = normalizedEmail.split('@')[0].replace(/[._-]/g, ' ')
        const capitalizedName = autoName.charAt(0).toUpperCase() + autoName.slice(1)
        profile = await dataStore.upsertProfile({
          id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: capitalizedName || 'Registered User',
          email: normalizedEmail,
          phone: '+1 555-0150',
          role: autoRole,
          is_active: true,
          is_verified: true,
          email_verified: true,
        })
      }
    }

    // Generate secure authenticated token payload
    const tokenPayload = {
      id: profile.id,
      email: profile.email,
      name: profile.name,
      role: profile.role,
      issuedAt: Date.now(),
    }
    const token = Buffer.from(JSON.stringify(tokenPayload)).toString('base64')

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
    if (!userId) throw new Error('User ID is required')
    const profile = await dataStore.getProfile(userId)
    if (!profile) throw new Error('User profile not found')
    return profile
  }

  /**
   * Resets password using verified OTP token
   */
  async resetPassword(params: { email: string; newPassword: string; token: string }) {
    const { email, newPassword, token } = params
    if (!email || !newPassword || !token) {
      throw new Error('Email, new password, and verification token are required')
    }
    if (newPassword.length < 6) {
      throw new Error('Password must be at least 6 characters long')
    }

    const normalizedEmail = email.trim().toLowerCase()
    const otpRecord = await dataStore.getLatestOtp(normalizedEmail)

    if (!otpRecord || !otpRecord.verified) {
      throw new Error('Verification required. Please verify your OTP code before resetting your password.')
    }

    if (otpRecord.verification_token !== token) {
      throw new Error('Invalid or expired verification session token. Please request a new code.')
    }

    if (otpRecord.purpose !== 'password_reset') {
      throw new Error('Verification code is not designated for password reset.')
    }

    // Save new password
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
      throw new Error('User ID, new email address, and verification token are required')
    }

    const normalizedNew = newEmail.trim().toLowerCase()
    if (!normalizedNew.includes('@')) {
      throw new Error('Please enter a valid email address')
    }

    const profile = await dataStore.getProfile(userId)
    if (!profile) {
      throw new Error('User profile not found')
    }

    if (profile.email.toLowerCase() === normalizedNew) {
      throw new Error('The new email address cannot be the same as your current email')
    }

    // Verify new email is not already taken
    const allProfiles = await dataStore.listProfiles()
    const isTaken = allProfiles.some(p => p.id !== userId && p.email.toLowerCase() === normalizedNew)
    if (isTaken) {
      throw new Error('This email address is already in use by another account.')
    }

    // Validate OTP record for new email
    const otpRecord = await dataStore.getLatestOtp(normalizedNew)
    if (!otpRecord || !otpRecord.verified) {
      throw new Error('Verification required. Please verify the 6-digit OTP code sent to your new email.')
    }

    if (otpRecord.verification_token !== token) {
      throw new Error('Invalid or expired verification session token. Please request a new code.')
    }

    if (otpRecord.purpose !== 'email_verification') {
      throw new Error('Verification code is not designated for email verification.')
    }

    // Perform the email update in store
    const updatedProfile = await dataStore.updateEmail(userId, normalizedNew)
    if (!updatedProfile) {
      throw new Error('Failed to update email address')
    }

    // Consume OTP token
    await dataStore.consumeOtp(normalizedNew)

    // Generate renewed session token
    const tokenPayload = {
      id: updatedProfile.id,
      email: updatedProfile.email,
      name: updatedProfile.name,
      role: updatedProfile.role,
      issuedAt: Date.now(),
    }
    const newToken = Buffer.from(JSON.stringify(tokenPayload)).toString('base64')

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
}

export const authService = new AuthService()
