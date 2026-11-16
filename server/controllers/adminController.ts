import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { adminService } from '../services/adminService'
import { supabaseMigrationService } from '../services/supabaseMigrationService'
import { badRequest } from '../utils/AppError'

const ASSIGNABLE_ROLES = ['buyer', 'owner', 'admin'] as const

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
    const adminId = req.user!.id

    const updated = await adminService.verifyProperty(id, !!isVerified, adminId)
    res.json({ success: true, data: updated, message: isVerified ? 'Property verified' : 'Property unverified' })
  } catch (err) {
    next(err)
  }
}

export async function updateUserRole(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = req.params.id as string
    const { role } = req.body
    const adminId = req.user!.id

    if (!ASSIGNABLE_ROLES.includes(role)) {
      throw badRequest(`Role must be one of: ${ASSIGNABLE_ROLES.join(', ')}.`, 'INVALID_ROLE')
    }

    const updated = await adminService.updateUserRole(id, role, adminId)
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
    const adminId = req.user!.id

    const updated = await adminService.updateSetting(key, value, adminId)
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

export async function migrateSupabaseData(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const result = await supabaseMigrationService.migrateAll()
    res.json({ success: true, data: result, message: 'Supabase data migration executed' })
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || 'Migration failed' })
  }
}
