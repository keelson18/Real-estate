import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { profileService } from '../services/profileService'
import { notFound } from '../utils/AppError'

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
    // Route guards already enforce self-or-admin; validator whitelists the payload
    const updated = await profileService.updateProfile(id, req.body, req.user!.id, req.user!.role)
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
