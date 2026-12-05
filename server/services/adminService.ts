import { dataStore } from '../db/dataStore'
import { Actor, AuditLog, NotificationLog, PlatformSetting, Property, UserProfile, UserRole } from '../types'
import { isSupabaseOnline } from '../db/supabaseClient'
import {
  PLATFORM_SETTING_DEFINITIONS,
  getSettingDefinition,
  validateSettingValue,
} from '../config/platformSettings'
import { badRequest, forbidden, notFound } from '../utils/AppError'
import { canAssignRole, canManageAccount, isAdminRole, type UserRole as RoleType } from '../config/roles'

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
    const agentsCount = users.filter((u) => u.role === 'agent').length
    const agenciesCount = users.filter((u) => u.role === 'agency').length
    const buyersCount = users.filter((u) => u.role === 'buyer' || u.role === 'renter').length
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
      agentsCount,
      agenciesCount,
      buyersCount,
      totalViewings: viewings.length,
      pendingViewings: viewings.filter((v) => v.status === 'pending').length,
      totalMessages: messages.length,
      totalNotifications: notifLogs.length,
      failedNotifications: notifLogs.filter((n) => n.status === 'failed').length,
      recentAuditsCount: auditLogs.length,
      notificationsSent: notifLogs.filter((n) => n.status === 'sent' || n.status === 'delivered').length,
    }
  }

  async verifyProperty(propertyId: string, isVerified: boolean, actor: Actor): Promise<Property | null> {
    const existing = await dataStore.getPropertyById(propertyId)
    if (!existing) throw notFound('Property not found.', 'PROPERTY_NOT_FOUND')

    const updated = await dataStore.updateProperty(propertyId, { is_verified: isVerified })
    if (updated) {
      await dataStore.logAudit({
        actor_id: actor.id,
        actor_email: actor.email,
        action: isVerified ? 'PROPERTY_VERIFIED' : 'PROPERTY_UNVERIFIED',
        target_type: 'property',
        target_id: propertyId,
        target_label: updated.title,
      })
    }
    return updated
  }

  async updateUserRole(userId: string, role: unknown, actor: Actor): Promise<UserProfile | null> {
    if (!canAssignRole(actor.role, role)) {
      throw forbidden(`Your role cannot assign the '${String(role)}' role.`, 'ROLE_ASSIGNMENT_FORBIDDEN')
    }
    const nextRole = role as RoleType

    const target = await dataStore.getProfile(userId)
    if (!target) throw notFound('User not found.', 'USER_NOT_FOUND')
    if (target.id === actor.id) {
      throw badRequest('You cannot change your own role.', 'CANNOT_CHANGE_OWN_ROLE')
    }
    if (!canManageAccount(actor, target)) {
      throw forbidden('You do not have permission to manage this account.', 'FORBIDDEN')
    }
    if (target.role === nextRole) return target

    // Prevent locking the platform out of administrative access.
    if (isAdminRole(target.role) && !isAdminRole(nextRole)) {
      const profiles = await dataStore.listProfiles()
      const remainingAdmins = profiles.filter(
        (profile) => profile.id !== target.id && profile.is_active !== false && isAdminRole(profile.role)
      )
      if (remainingAdmins.length === 0) {
        throw badRequest('The last active administrator cannot be demoted.', 'LAST_ADMIN_PROTECTED')
      }
      if (target.role === 'super_admin' && !remainingAdmins.some((profile) => profile.role === 'super_admin')) {
        throw badRequest('The last super administrator cannot be demoted.', 'LAST_SUPER_ADMIN_PROTECTED')
      }
    }

    const updated = await dataStore.updateProfileFields(userId, { role: nextRole as UserRole })
    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
      action: 'USER_ROLE_CHANGED',
      target_type: 'user',
      target_id: userId,
      target_label: target.email,
      metadata: { previousRole: target.role, newRole: nextRole },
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

  async updateSetting(key: string, value: unknown, actor: Actor): Promise<PlatformSetting> {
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
      actor_id: actor.id,
      actor_email: actor.email,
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
      (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL) && process.env.SUPABASE_SERVICE_ROLE_KEY
    )
    const remoteConnected = isSupabaseOnline()
    const lastSettingUpdate = settings
      .map((setting) => setting.updated_at)
      .filter(Boolean)
      .sort()
      .pop()

    return {
      dataStore: {
        mode: 'supabase',
        remoteConfigured: supabaseConfigured,
        remoteConnected,
      },
      email: {
        providerConfigured: supabaseConfigured,
        provider: 'supabase-auth',
      },
      auth: { provider: 'Supabase Auth' },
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
