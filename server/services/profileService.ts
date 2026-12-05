import { dataStore } from '../db/dataStore'
import { Actor, UserProfile } from '../types'
import { forbidden, notFound } from '../utils/AppError'
import { canManageAccount, isAdminRole } from '../config/roles'

export class ProfileService {
  async getProfile(userId: string): Promise<UserProfile | null> {
    return dataStore.getProfile(userId)
  }

  async updateProfile(
    userId: string,
    updates: Partial<UserProfile>,
    actor: Actor
  ): Promise<UserProfile> {
    const existing = await dataStore.getProfile(userId)
    if (!existing) throw notFound('Profile not found', 'PROFILE_NOT_FOUND')

    if (actor.id !== userId) {
      if (!isAdminRole(actor.role) || !canManageAccount(actor, existing)) {
        throw forbidden('You do not have permission to modify this profile.', 'FORBIDDEN')
      }
    } else if (updates.is_active === false) {
      throw forbidden('You cannot deactivate your own account.', 'CANNOT_DEACTIVATE_SELF')
    }

    const updated = await dataStore.upsertProfile({ ...updates, id: userId })
    await dataStore.logAudit({
      actor_id: actor.id,
      actor_email: actor.email,
      action: 'PROFILE_UPDATED',
      target_type: 'user',
      target_id: userId,
      target_label: `Profile updated for ${updated.email}`,
      metadata: updates as Record<string, unknown>,
    })
    return updated
  }

  async listUsers(): Promise<UserProfile[]> {
    return dataStore.listProfiles()
  }
}

export const profileService = new ProfileService()
