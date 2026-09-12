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
    const { email, name, phone, role, verificationToken } = req.body
    const result = await authService.finalizeRegistration({
      email,
      name,
      phone,
      role,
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
    const { userId, newEmail, token } = req.body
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
