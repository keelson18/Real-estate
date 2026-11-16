import { dataStore } from '../db/dataStore'
import { AuditLog, NotificationLog, PlatformSetting, Property, UserProfile } from '../types'
import { isSupabaseOnline } from '../db/supabaseClient'
import {
  PLATFORM_SETTING_DEFINITIONS,
  getSettingDefinition,
  validateSettingValue,
} from '../config/platformSettings'
import { badRequest } from '../utils/AppError'

const SESSION_TTL_DAYS = 7

export interface PlatformSettingView extends PlatformSetting {
  label: string
  effect: string
  type: 'boolean' | 'number' | 'select' | 'unknown'
  category: string
  options?: Array<{ value: string; label: string }>
  min?: number
  max?: number
  unit?: string
  default_value?: boolean | number | string
  known: boolean
}

export class AdminService {
  async getDashboardStats() {
    const [properties, users, auditLogs, notifLogs, viewings, messages] = await Promise.all([
      dataStore.listProperties({}),
      dataStore.listProfiles(),
      dataStore.listAuditLogs(),
      dataStore.listNotificationLogs(),
      dataStore.listAllViewingRequests(),
      dataStore.listAllMessages(),
    ])

    const totalProperties = properties.length
    const verifiedProperties = properties.filter((p) => p.is_verified).length
    const pendingProperties = properties.filter((p) => p.status === 'pending').length
    const availableProperties = properties.filter((p) => p.status === 'available').length
    const totalUsers = users.length
    const ownersCount = users.filter((u) => u.role === 'owner').length
    const buyersCount = users.filter((u) => u.role === 'buyer').length
    const activeUsers = users.filter((u) => u.is_active !== false).length
    const suspendedUsers = totalUsers - activeUsers
    const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
    const newUsersThisWeek = users.filter((u) => {
      const created = new Date(u.created_at).getTime()
      return Number.isFinite(created) && created >= weekAgo
    }).length

    return {
      totalProperties,
      verifiedProperties,
      pendingProperties,
      availableProperties,
      totalUsers,
      activeUsers,
      suspendedUsers,
      newUsersThisWeek,
      ownersCount,
      buyersCount,
      totalViewings: viewings.length,
      pendingViewings: viewings.filter((v) => v.status === 'pending').length,
      totalMessages: messages.length,
      totalNotifications: notifLogs.length,
      failedNotifications: notifLogs.filter((n) => n.status === 'failed').length,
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

  /**
   * Returns stored settings merged with the server-side definition so the admin
   * UI renders types, ranges and effects from a single source of truth.
   */
  async getSettings(): Promise<PlatformSettingView[]> {
    const stored = await dataStore.getSettings()
    const byKey = new Map(stored.map((setting) => [setting.key, setting]))

    const views: PlatformSettingView[] = PLATFORM_SETTING_DEFINITIONS.map((definition) => {
      const setting = byKey.get(definition.key)
      byKey.delete(definition.key)
      return {
        key: definition.key,
        value: setting ? setting.value : definition.defaultValue,
        description: definition.description,
        updated_at: setting?.updated_at ?? '',
        label: definition.label,
        effect: definition.effect,
        type: definition.type,
        category: definition.category,
        options: definition.options,
        min: definition.min,
        max: definition.max,
        unit: definition.unit,
        default_value: definition.defaultValue,
        known: true,
      }
    })

    // Preserve any settings that exist in storage but have no definition yet
    for (const setting of byKey.values()) {
      views.push({
        ...setting,
        label: setting.key,
        effect: 'No server-side behaviour is attached to this setting.',
        type: 'unknown',
        category: 'unrecognised',
        known: false,
      })
    }

    return views
  }

  async updateSetting(key: string, value: unknown, adminId: string): Promise<PlatformSetting> {
    const definition = getSettingDefinition(key)
    if (!definition) {
      throw badRequest(`Unknown platform setting "${key}".`, 'UNKNOWN_SETTING')
    }

    const validation = validateSettingValue(key, value)
    if (!validation.ok) {
      throw badRequest(validation.error || 'Invalid setting value.', 'INVALID_SETTING_VALUE')
    }

    const setting = await dataStore.updateSetting(key, validation.value)
    await dataStore.logAudit({
      actor_id: adminId,
      actor_email: 'admin@xproperty.com',
      action: 'SETTING_UPDATED',
      target_type: 'platform_setting',
      target_id: key,
      metadata: { key, value: validation.value },
    })
    return setting
  }

  /**
   * Runtime facts reported directly by the server. Deliberately free of network
   * calls and secrets so the admin UI can present trustworthy status.
   */
  async getSystemStatus() {
    const [properties, users, notifications, audits, settings] = await Promise.all([
      dataStore.listProperties({}),
      dataStore.listProfiles(),
      dataStore.listNotificationLogs(),
      dataStore.listAuditLogs(),
      dataStore.getSettings(),
    ])

    const supabaseConfigured = Boolean(
      (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL) &&
        (process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
          process.env.VITE_SUPABASE_ANON_KEY ||
          process.env.SUPABASE_SERVICE_ROLE_KEY ||
          process.env.SUPABASE_ANON_KEY)
    )
    const remoteConnected = isSupabaseOnline()
    const emailProviderConfigured = Boolean(
      process.env.RESEND_API_KEY ||
        (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)
    )
    const lastSettingUpdate = settings
      .map((setting) => setting.updated_at)
      .filter(Boolean)
      .sort()
      .pop()

    return {
      dataStore: {
        mode: remoteConnected ? 'supabase' : 'local',
        remoteConfigured: supabaseConfigured,
        remoteConnected,
      },
      email: {
        providerConfigured: emailProviderConfigured,
        provider: emailProviderConfigured
          ? process.env.RESEND_API_KEY
            ? 'resend'
            : 'smtp'
          : 'simulated',
      },
      auth: {
        tokenTtlDays: SESSION_TTL_DAYS,
        signingSecretConfigured: Boolean(process.env.AUTH_TOKEN_SECRET || process.env.SESSION_SECRET),
        otpPreviewEnabled: process.env.ALLOW_OTP_PREVIEW === 'true',
      },
      runtime: {
        environment: process.env.NODE_ENV || 'development',
        nodeVersion: process.version,
        uptimeSeconds: Math.round(process.uptime()),
        serverTime: new Date().toISOString(),
      },
      records: {
        properties: properties.length,
        users: users.length,
        notifications: notifications.length,
        auditEntries: audits.length,
        settings: settings.length,
      },
      settings: {
        lastUpdatedAt: lastSettingUpdate || null,
      },
    }
  }
}

export const adminService = new AdminService()
