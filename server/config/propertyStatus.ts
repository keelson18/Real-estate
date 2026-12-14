import type { PropertyStatus } from '../types'
import { PROPERTY_STATUSES } from './referenceData'

/**
 * Explicit listing lifecycle.
 *
 * Owners mark their own properties reserved/sold/rented and may archive or
 * withdraw them. Only moderators may approve a pending listing or restore an
 * archived listing straight to the public marketplace, so those two transitions
 * are additionally gated by an administrative role below.
 */
export const PROPERTY_STATUS_TRANSITIONS: Record<PropertyStatus, readonly PropertyStatus[]> = {
  draft: ['pending', 'archived'],
  pending: ['available', 'draft', 'archived'],
  available: ['pending', 'reserved', 'sold', 'rented', 'archived'],
  reserved: ['available', 'sold', 'rented', 'archived'],
  sold: ['archived'],
  rented: ['available', 'archived'],
  archived: ['draft', 'pending', 'available'],
}

/**
 * Statuses the public marketplace may expose. Draft, pending-moderation and
 * archived listings are never visible to anonymous users or other accounts.
 */
export const PUBLICLY_VISIBLE_PROPERTY_STATUSES: readonly PropertyStatus[] = [
  'available',
  'reserved',
  'sold',
  'rented',
]

const OWNER_FORBIDDEN_TRANSITIONS: ReadonlyArray<`${PropertyStatus}->${PropertyStatus}`> = [
  'pending->available', // approval is a moderation action
  'archived->available', // restoring straight to public is a moderation action
]

export function isPropertyStatus(value: unknown): value is PropertyStatus {
  return typeof value === 'string' && (PROPERTY_STATUSES as readonly string[]).includes(value)
}

export function isPubliclyVisibleStatus(status: string | null | undefined): boolean {
  return typeof status === 'string' && (PUBLICLY_VISIBLE_PROPERTY_STATUSES as readonly string[]).includes(status)
}

/**
 * Resolves whether a transition is legal for the acting account. `isAdmin`
 * reflects a moderator permission, not merely an administrative role.
 */
export function canTransitionStatus(
  from: string,
  to: string,
  options: { isAdmin: boolean; isOwner: boolean }
): boolean {
  if (!isPropertyStatus(from) || !isPropertyStatus(to)) return false
  if (from === to) return true
  if (!PROPERTY_STATUS_TRANSITIONS[from].includes(to)) return false
  if (options.isAdmin) return true
  if (!options.isOwner) return false
  return !OWNER_FORBIDDEN_TRANSITIONS.includes(`${from}->${to}`)
}
