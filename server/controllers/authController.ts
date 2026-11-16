import { Request, Response, NextFunction } from 'express'
import { authService } from '../services/authService'

export async function sendOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, name, purpose } = req.body
    const result = await authService.sendOtp(email, name, purpose)
    
    if (result.success === false) {
      return res.status(400).json(result)
    }

    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}
export async function verifyOtp(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, code } = req.body
    const result = await authService.verifyOtp(email, code)

    if (!result.verified) {
      return res.status(400).json({
        success: false,
        error: result.error || 'Verification failed',
      })
    }

    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}

export async function finalizeRegistration(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, name, phone, role, password, verificationToken } = req.body
    const result = await authService.finalizeRegistration({
      email,
      name,
      phone,
      role,
      password,
      verificationToken,
    })

    res.status(201).json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}

export async function login(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, password } = req.body
    if (!email || typeof email !== 'string' || !email.trim()) {
      return res.status(400).json({
        success: false,
        error: 'Email address is required',
      })
    }
    if (!password || typeof password !== 'string' || password.trim() === '') {
      return res.status(400).json({
        success: false,
        error: 'Password is required and cannot be empty',
      })
    }

    const result = await authService.login({ email, password })

    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}

export async function resetPassword(req: Request, res: Response, next: NextFunction) {
  try {
    const { email, newPassword, token } = req.body
    if (!email || !newPassword || !token) {
      return res.status(400).json({
        success: false,
        error: 'Email, new password, and verification token are required',
      })
    }
    const result = await authService.resetPassword({ email, newPassword, token })
    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}

export async function changeEmail(req: Request, res: Response, next: NextFunction) {
  try {
    const authUser = (req as any).user
    if (!authUser || !authUser.id) {
      return res.status(401).json({
        success: false,
        error: 'Authentication required. Please sign in to change your email.',
      })
    }
    const userId = authUser.id
    const { newEmail, token } = req.body
    if (!newEmail || !token) {
      return res.status(400).json({
        success: false,
        error: 'New email address and verification token are required.',
      })
    }
    const result = await authService.changeEmail({ userId, newEmail, token })
    res.json({
      success: true,
      data: result,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}

export async function changePassword(req: Request, res: Response, next: NextFunction) {
  try {
    const authUser = (req as any).user
    if (!authUser?.id) {
      return res.status(401).json({ success: false, error: 'Authentication required.' })
    }
    const { currentPassword, newPassword } = req.body
    const result = await authService.changePassword({
      userId: authUser.id,
      currentPassword,
      newPassword,
    })
    res.json({ success: true, data: result, timestamp: new Date().toISOString() })
  } catch (err: any) {
    next(err)
  }
}

export async function getMe(req: Request, res: Response, next: NextFunction) {
  try {
    const user = (req as any).user
    if (!user?.id) {
      return res.status(401).json({ success: false, error: 'Not authenticated' })
    }
    const profile = await authService.getMe(user.id)
    res.json({
      success: true,
      data: profile,
      timestamp: new Date().toISOString(),
    })
  } catch (err: any) {
    next(err)
  }
}
