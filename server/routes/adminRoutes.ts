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
} from '../controllers/adminController'
import { requireAuth, requirePermission } from '../middleware/authMiddleware'

const router = Router()

// Every administrative endpoint requires an authenticated account with the
// specific granular permission for that operation. Super administrators inherit
// every administrator permission through the central role map.
router.use(requireAuth)

router.get('/stats', requirePermission('admin.dashboard'), getAdminStats)
router.patch('/properties/:id/verify', requirePermission('property.verify'), verifyProperty)
router.patch('/users/:id/role', requirePermission('user.assign_role'), updateUserRole)
router.get('/audit-logs', requirePermission('admin.audit.read'), getAuditLogs)
router.get('/notification-logs', requirePermission('admin.notifications.read'), getNotificationLogs)
router.get('/settings', requirePermission('admin.settings.manage'), getPlatformSettings)
router.patch('/settings/:key', requirePermission('admin.settings.manage'), updatePlatformSetting)
router.get('/system-status', requirePermission('admin.dashboard'), getSystemStatus)
router.get('/supabase/status', requirePermission('admin.dashboard'), getSupabaseStatus)

export default router
