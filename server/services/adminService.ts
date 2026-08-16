import { dataStore } from '../db/dataStore'
import { AuditLog, NotificationLog, PlatformSetting, Property, UserProfile } from '../types'

export class AdminService {
  async getDashboardStats() {
    const [properties, users, auditLogs, notifLogs] = await Promise.all([
      dataStore.listProperties({}),
      dataStore.listProfiles(),
      dataStore.listAuditLogs(),
      dataStore.listNotificationLogs(),
    ])

    const totalProperties = properties.length
    const verifiedProperties = properties.filter((p) => p.is_verified).length
    const pendingProperties = properties.filter((p) => p.status === 'pending').length
    const totalUsers = users.length
    const ownersCount = users.filter((u) => u.role === 'owner').length
    const buyersCount = users.filter((u) => u.role === 'buyer').length

    return {
      totalProperties,
      verifiedProperties,
      pendingProperties,
      totalUsers,
      ownersCount,
      buyersCount,
      recentAuditsCount: auditLogs.length,
      notificationsSent: notifLogs.length,
    }
  }

  async verifyProperty(propertyId: string, isVerified: boolean, adminId: string): Promise<Property | null> {
    const updated = await dataStore.updateProperty(propertyId, { is_verified: isVerified })
    if (updated) {
      await dataStore.logAudit({
        actor_id: adminId,
        actor_email: 'admin@xproperty.com',
        action: isVerified ? 'PROPERTY_VERIFIED' : 'PROPERTY_UNVERIFIED',
        target_type: 'property',
        target_id: propertyId,
        target_label: updated.title,
      })
    }
    return updated
  }

  async updateUserRole(userId: string, role: 'buyer' | 'owner' | 'admin', adminId: string): Promise<UserProfile | null> {
    const updated = await dataStore.upsertProfile({ id: userId, role })
    await dataStore.logAudit({
      actor_id: adminId,
      actor_email: 'admin@xproperty.com',
      action: 'USER_ROLE_CHANGED',
      target_type: 'user',
      target_id: userId,
      metadata: { newRole: role },
    })
    return updated
  }

  async getAuditLogs(): Promise<AuditLog[]> {
    return dataStore.listAuditLogs()
  }

  async getNotificationLogs(): Promise<NotificationLog[]> {
    return dataStore.listNotificationLogs()
  }

  async getSettings(): Promise<PlatformSetting[]> {
    return dataStore.getSettings()
  }

  async updateSetting(key: string, value: any, adminId: string): Promise<PlatformSetting> {
    const setting = await dataStore.updateSetting(key, value)
    await dataStore.logAudit({
      actor_id: adminId,
      actor_email: 'admin@xproperty.com',
      action: 'SETTING_UPDATED',
      target_type: 'platform_setting',
      target_id: key,
      metadata: { key, value },
    })
    return setting
  }
}

export const adminService = new AdminService()
