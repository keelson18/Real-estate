import { Request, Response, NextFunction } from 'express'
import { profileService } from '../services/profileService'

export async function getProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const profile = await profileService.getProfile(id)
    if (!profile) {
      return res.status(404).json({ success: false, error: 'Profile not found' })
    }
    res.json({ success: true, data: profile })
  } catch (err) {
    next(err)
  }
}

export async function updateProfile(req: Request, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const updated = await profileService.updateProfile(id, req.body)
    res.json({ success: true, data: updated })
  } catch (err) {
    next(err)
  }
}

export async function listUsers(req: Request, res: Response, next: NextFunction) {
  try {
    const users = await profileService.listUsers()
    res.json({ success: true, data: users })
  } catch (err) {
    next(err)
  }
}
