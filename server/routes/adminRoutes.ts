import { Router } from 'express'
import {
  getAdminStats,
  verifyProperty,
  updateUserRole,
  getAuditLogs,
  getNotificationLogs,
  getPlatformSettings,
  updatePlatformSetting,
  getSystemStatus,
  getSupabaseStatus,
  migrateSupabaseData,
} from '../controllers/adminController'
import { requireAuth, requireRole } from '../middleware/authMiddleware'

const router = Router()

// Every administrative endpoint requires an authenticated administrator
router.use(requireAuth, requireRole('admin'))

router.get('/stats', getAdminStats)
router.patch('/properties/:id/verify', verifyProperty)
router.patch('/users/:id/role', updateUserRole)
router.get('/audit-logs', getAuditLogs)
router.get('/notification-logs', getNotificationLogs)
router.get('/settings', getPlatformSettings)
router.patch('/settings/:key', updatePlatformSetting)
router.get('/system-status', getSystemStatus)
router.get('/supabase/status', getSupabaseStatus)
router.post('/supabase/migrate', migrateSupabaseData)

export default router
