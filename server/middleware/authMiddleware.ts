import { Request, Response, NextFunction } from 'express'
import { getSupabaseClient } from '../db/supabaseClient'
import { dataStore } from '../db/dataStore'
import { AuthenticatedUser } from '../types'
import { verifySessionToken } from '../services/tokenService'
import {
  isUserRole,
  hasAnyPermission,
  hasPermission,
  roleSatisfies,
  type Permission,
  type UserRole,
} from '../config/roles'

export interface AuthRequest extends Request {
  user?: AuthenticatedUser
}

async function resolveProfileUser(userId: string, fallback: { email?: string; name?: string }) {
  const profile = await dataStore.getProfile(userId)
  if (!profile) return { user: null as AuthenticatedUser | null, profile: null }
  if (profile.is_active === false) return { user: null as AuthenticatedUser | null, profile }

  const user: AuthenticatedUser = {
    id: profile.id,
    email: profile.email || fallback.email || '',
    name: profile.name || fallback.name || 'User',
    // Never trust an unrecognised role from storage; fail closed to the least
    // privileged marketplace role.
    role: isUserRole(profile.role) ? profile.role : 'buyer',
    agency_id: profile.agency_id,
  }
  return { user, profile }
}

/**
 * Attaches req.user when a valid credential is supplied.
 * Invalid or expired credentials receive an immediate 401 so clients can drop
 * stale sessions instead of silently continuing as an anonymous user.
 */
export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader) return next()

    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Malformed Authorization header. Expected "Bearer <token>".',
        code: 'INVALID_AUTHORIZATION_HEADER',
      })
    }

    const token = authHeader.slice('Bearer '.length).trim()
    if (!token) return next()

    // Test fixture sessions are not accepted in production. Real client sessions
    // are Supabase JWTs verified by Supabase Auth below.
    if (process.env.NODE_ENV === 'test') {
      const session = verifySessionToken(token)
      if (session) {
        const { user, profile } = await resolveProfileUser(session.id, session)
        if (!user) {
          if (profile && profile.is_active === false) {
            return res.status(403).json({
              success: false,
              error: 'This account has been suspended. Please contact support.',
              code: 'ACCOUNT_SUSPENDED',
            })
          }
          return res.status(401).json({
            success: false,
            error: 'Your session is no longer valid. Please sign in again.',
            code: 'SESSION_INVALID',
          })
        }
        req.user = user
        return next()
      }
    }

    // 2. Supabase Auth JWT (signature verified remotely by Supabase)
    if (token.split('.').length === 3) {
      const client = getSupabaseClient()
      if (client) {
        try {
          const { data: { user }, error } = await client.auth.getUser(token)
          if (!error && user) {
            const { user: resolved, profile } = await resolveProfileUser(user.id, {
              email: user.email,
              name: user.user_metadata?.name,
            })

            if (!resolved && profile && profile.is_active === false) {
              return res.status(403).json({
                success: false,
                error: 'This account has been suspended. Please contact support.',
                code: 'ACCOUNT_SUSPENDED',
              })
            }

            req.user = resolved || {
              id: user.id,
              email: user.email || '',
              name: (user.user_metadata?.name as string) || 'User',
              // User metadata is editable by the account holder. Never use it
              // to grant privileged roles when the authoritative profile is absent.
              role: 'buyer',
            }
            return next()
          }
        } catch (_) {
          // fall through to rejection below
        }
      }
    }

    return res.status(401).json({
      success: false,
      error: 'Your session is invalid or has expired. Please sign in again.',
      code: 'SESSION_INVALID',
    })
  } catch (err) {
    return next(err)
  }
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to access this resource.',
      code: 'UNAUTHENTICATED',
    })
  }
  next()
}

export function requireRole(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required', code: 'UNAUTHENTICATED' })
    }
    if (!roles.some((role) => roleSatisfies(req.user!.role, role))) {
      return res.status(403).json({
        success: false,
        error: `Forbidden. Role '${req.user.role}' is not authorized for this operation. Required: ${roles.join(', ')}`,
        code: 'FORBIDDEN',
      })
    }
    next()
  }
}

/**
 * Allows the authenticated owner of `paramName` through, or any of the listed roles.
 */
export function requireSelfOrRole(paramName: string, ...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required', code: 'UNAUTHENTICATED' })
    }
    const targetId = String(req.params[paramName] ?? '')
    if (req.user.id === targetId || roles.some((role) => roleSatisfies(req.user!.role, role))) {
      return next()
    }
    return res.status(403).json({
      success: false,
      error: 'You do not have permission to access this resource.',
      code: 'FORBIDDEN',
    })
  }
}

/** Requires a single granular permission derived from the authoritative role. */
export function requirePermission(permission: Permission) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required', code: 'UNAUTHENTICATED' })
    }
    if (!hasPermission(req.user.role, permission)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden. This operation requires the '${permission}' permission.`,
        code: 'FORBIDDEN',
      })
    }
    next()
  }
}

/** Requires at least one of the supplied permissions. */
export function requireAnyPermission(...permissions: Permission[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required', code: 'UNAUTHENTICATED' })
    }
    if (!hasAnyPermission(req.user.role, permissions)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden. This operation requires one of: ${permissions.join(', ')}.`,
        code: 'FORBIDDEN',
      })
    }
    next()
  }
}
