import { Request, Response, NextFunction } from 'express'
import { authService } from '../services/authService'

/** Mounted only in tests; production sign-in is handled directly by Supabase Auth. */
export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await authService.login(req.body)
    res.json({ success: true, data: result, timestamp: new Date().toISOString() })
  } catch (err) {
    next(err)
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user
    const profile = await authService.getMe(user.id)
    res.json({ success: true, data: profile, timestamp: new Date().toISOString() })
  } catch (err) {
    next(err)
  }
}
