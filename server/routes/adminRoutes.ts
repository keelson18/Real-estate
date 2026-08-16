import { Router } from 'express'
import {
  getAdminStats,
  verifyProperty,
  updateUserRole,
  getAuditLogs,
  getNotificationLogs,
  getPlatformSettings,
  updatePlatformSetting,
} from '../controllers/adminController'

const router = Router()

router.get('/stats', getAdminStats)
router.patch('/properties/:id/verify', verifyProperty)
router.patch('/users/:id/role', updateUserRole)
router.get('/audit-logs', getAuditLogs)
router.get('/notification-logs', getNotificationLogs)
router.get('/settings', getPlatformSettings)
router.patch('/settings/:key', updatePlatformSetting)

export default router
