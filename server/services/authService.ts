import { dataStore } from '../db/dataStore'
import { issueSessionToken } from './tokenService'
import { AppError, notFound, unauthorized, forbidden } from '../utils/AppError'

/** Test-only fixture authentication. Production sessions are issued by Supabase Auth. */
export class AuthService {
  async login(params: { email: string; password?: string }) {
    if (process.env.NODE_ENV !== 'test') {
      throw new AppError('Sign-in is handled by Supabase Auth.', 404, 'ROUTE_NOT_FOUND')
    }

    const { email, password } = params
    if (!email?.trim() || !password?.trim() || !(await dataStore.verifyPassword(email, password))) {
      throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS')
    }

    const profile = (await dataStore.listProfiles()).find((entry) => entry.email.toLowerCase() === email.trim().toLowerCase())
    if (!profile) throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS')
    if (profile.is_active === false) throw forbidden('This account has been suspended. Please contact support.', 'ACCOUNT_SUSPENDED')

    const token = issueSessionToken({ id: profile.id, email: profile.email, name: profile.name, role: profile.role })
    return {
      success: true,
      token,
      user: { id: profile.id, email: profile.email, user_metadata: { name: profile.name, role: profile.role } },
      profile,
    }
  }

  async getMe(userId: string) {
    const profile = await dataStore.getProfile(userId)
    if (!profile) throw notFound('User profile not found', 'PROFILE_NOT_FOUND')
    return profile
  }
}

export const authService = new AuthService()
