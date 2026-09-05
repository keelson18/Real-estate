import { Response, NextFunction } from 'express'
import { AuthRequest } from '../middleware/authMiddleware'
import { profileService } from '../services/profileService'
import { adminService } from '../services/adminService'
import { architectureService } from '../services/architectureService'
import { supabaseMigrationService } from '../services/supabaseMigrationService'

// Profiles
export async function getProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = (req.params.id as string) || req.user?.id
    if (!id) return res.status(400).json({ success: false, error: 'User ID required' })

    const profile = await profileService.getProfile(id)
    if (!profile) return res.status(404).json({ success: false, error: 'User profile not found' })

    res.json({ success: true, data: profile })
  } catch (err) {
    next(err)
  }
}

export async function updateProfile(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const id = (req.params.id as string) || req.user?.id || 'usr-buyer-01'
    const updated = await profileService.updateProfile(id, req.body)
    res.json({ success: true, data: updated, message: 'Profile updated successfully.' })
  } catch (err) {
    next(err)
  }
}

export async function listUsers(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const users = await profileService.listUsers()
    res.json({ success: true, data: users, count: users.length })
  } catch (err) {
    next(err)
  }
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
    const adminId = req.user?.id || 'usr-admin-01'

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
    const adminId = req.user?.id || 'usr-admin-01'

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
    const adminId = req.user?.id || 'usr-admin-01'

    const updated = await adminService.updateSetting(key, value, adminId)
    res.json({ success: true, data: updated, message: 'Setting updated successfully.' })
  } catch (err) {
    next(err)
  }
}

// System Architecture Status
export async function getArchitectureStatus(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const status = await architectureService.getArchitectureStatus()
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
