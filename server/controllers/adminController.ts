import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { adminService } from '../services/adminService'
import { supabaseMigrationService } from '../services/supabaseMigrationService'
import { badRequest } from '../utils/AppError'
import { isUserRole } from '../config/roles'
import { Actor } from '../types'

function actorFrom(req: AuthRequest): Actor {
  const user = req.user!
  return { id: user.id, email: user.email, role: user.role, name: user.name, agency_id: user.agency_id }
}

// Admin
export async function getAdminStats(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const stats = await adminService.getDashboardStats()
    res.json({ success: true, data: stats })
  } catch (err) {
    next(err)
  }
}

export async function verifyProperty(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const { isVerified } = req.body
    if (typeof isVerified !== 'boolean') {
      throw badRequest('isVerified must be a boolean.', 'INVALID_VERIFICATION_STATE')
    }

    const updated = await adminService.verifyProperty(id, isVerified, actorFrom(req))
    res.json({ success: true, data: updated, message: isVerified ? 'Property verified' : 'Property unverified' })
  } catch (err) {
    next(err)
  }
}

export async function updateUserRole(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const { role } = req.body

    if (!isUserRole(role)) {
      throw badRequest('Invalid role supplied.', 'INVALID_ROLE')
    }

    const updated = await adminService.updateUserRole(id, role, actorFrom(req))
    res.json({ success: true, data: updated, message: `User role updated to ${role}.` })
  } catch (err) {
    next(err)
  }
}

export async function getAuditLogs(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const logs = await adminService.getAuditLogs()
    res.json({ success: true, data: logs, count: logs.length })
  } catch (err) {
    next(err)
  }
}

export async function getNotificationLogs(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const logs = await adminService.getNotificationLogs()
    res.json({ success: true, data: logs, count: logs.length })
  } catch (err) {
    next(err)
  }
}

export async function getPlatformSettings(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const settings = await adminService.getSettings()
    res.json({ success: true, data: settings })
  } catch (err) {
    next(err)
  }
}

export async function updatePlatformSetting(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const key = req.params.key as string
    const { value } = req.body

    const updated = await adminService.updateSetting(key, value, actorFrom(req))
    res.json({ success: true, data: updated, message: 'Setting updated successfully.' })
  } catch (err) {
    next(err)
  }
}

// Reliable runtime status reported by the server (no network probes, no secrets)
export async function getSystemStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const status = await adminService.getSystemStatus()
    res.json({ success: true, data: status })
  } catch (err) {
    next(err)
  }
}

// Supabase Status & Migration
export async function getSupabaseStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const status = await supabaseMigrationService.getStatus()
    res.json({ success: true, data: status })
  } catch (err) {
    next(err)
  }
}
