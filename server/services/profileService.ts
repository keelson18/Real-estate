import { dataStore } from '../db/dataStore'
import { UserProfile } from '../types'
import { notFound } from '../utils/AppError'

export class ProfileService {
  async getProfile(userId: string): Promise<UserProfile | null> {
    return dataStore.getProfile(userId)
  }

  async updateProfile(
    userId: string,
    updates: Partial<UserProfile>,
    actorId: string,
    actorRole: string
  ): Promise<UserProfile> {
    const existing = await dataStore.getProfile(userId)
    if (!existing) throw notFound('Profile not found', 'PROFILE_NOT_FOUND')

    const updated = await dataStore.upsertProfile({ ...updates, id: userId })
    await dataStore.logAudit({
      actor_id: actorId,
      actor_email: actorRole === 'admin' ? 'admin@xproperty.com' : updated.email,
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
