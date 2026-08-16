import { Request, Response, NextFunction } from 'express'
import { getSupabaseClient } from '../db/supabaseClient'
import { dataStore } from '../db/dataStore'
import { AuthenticatedUser } from '../types'

export interface AuthRequest extends Request {
  user?: AuthenticatedUser
}

export async function authMiddleware(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next() // Unauthenticated, user remains undefined
    }

    const token = authHeader.split(' ')[1]
    if (!token) return next()

    // 1. Try Supabase Auth verification if configured
    const client = getSupabaseClient()
    if (client) {
      try {
        const { data: { user }, error } = await client.auth.getUser(token)
        if (!error && user) {
          const profile = await dataStore.getProfile(user.id)
          req.user = {
            id: user.id,
            email: user.email || '',
            name: profile?.name || user.user_metadata?.name || 'User',
            role: (profile?.role || user.user_metadata?.role || 'buyer') as any,
          }
          return next()
        }
      } catch (_) {}
    }

    // 2. Fallback / Dev token decoding if passed as base64 or user-id string
    if (token.startsWith('usr-') || token.startsWith('demo-')) {
      const profile = await dataStore.getProfile(token)
      if (profile) {
        req.user = {
          id: profile.id,
          email: profile.email,
          name: profile.name,
          role: profile.role,
        }
        return next()
      }
    }

    // Attempt base64 JSON payload decode for development
    try {
      const decoded = JSON.parse(Buffer.from(token, 'base64').toString('utf-8'))
      if (decoded && decoded.id) {
        req.user = {
          id: decoded.id,
          email: decoded.email || '',
          name: decoded.name || 'User',
          role: decoded.role || 'buyer',
        }
      }
    } catch (_) {}

    next()
  } catch (err) {
    next()
  }
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in to access this resource.',
    })
  }
  next()
}

export function requireRole(...roles: Array<'buyer' | 'owner' | 'admin'>) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ success: false, error: 'Authentication required' })
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: `Forbidden. Role '${req.user.role}' is not authorized for this operation. Required: ${roles.join(', ')}`,
      })
    }
    next()
  }
}
