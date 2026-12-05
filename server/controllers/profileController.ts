import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { profileService } from '../services/profileService'
import { notFound } from '../utils/AppError'
import { Actor } from '../types'

function actorFrom(req: AuthRequest): Actor {
  const user = req.user!
  return { id: user.id, email: user.email, role: user.role, name: user.name, agency_id: user.agency_id }
}

export async function getProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const profile = await profileService.getProfile(id)
    if (!profile) {
      throw notFound('Profile not found', 'PROFILE_NOT_FOUND')
    }
    res.json({ success: true, data: profile })
  } catch (err) {
    next(err)
  }
}

export async function updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    // Route guards already enforce self-or-admin; the validator whitelists the
    // payload and the service enforces account-management rules.
    const updated = await profileService.updateProfile(id, req.body, actorFrom(req))
    res.json({ success: true, data: updated })
  } catch (err) {
    next(err)
  }
}

export async function listUsers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const users = await profileService.listUsers()
    res.json({ success: true, data: users })
  } catch (err) {
    next(err)
  }
}
