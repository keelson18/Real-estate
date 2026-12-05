/**
 * Central role and permission definitions.
 *
 * Roles are stored authoritatively in public.profiles. Application code must
 * never trust a role supplied by the client or by editable Supabase user
 * metadata. The helpers here are intentionally pure so they can be unit tested
 * and reused by both Express middleware and service-layer checks.
 */

export const USER_ROLES = [
  'buyer',
  'renter',
  'owner',
  'agent',
  'agency',
  'admin',
  'super_admin',
] as const

export type UserRole = (typeof USER_ROLES)[number]

/** Roles that may publish and manage listings. */
export const LISTING_ROLES: readonly UserRole[] = ['owner', 'agent', 'agency', 'admin', 'super_admin']

/** Administrative roles. `super_admin` is a strict superset of `admin`. */
export const ADMIN_ROLES: readonly UserRole[] = ['admin', 'super_admin']

/** Roles that may be selected during public self-service sign-up. */
export const SELF_SIGNUP_ROLES: readonly UserRole[] = ['buyer', 'renter', 'owner', 'agent']

export const PERMISSIONS = [
  'property.create',
  'property.update.own',
  'property.update.any',
  'property.delete.own',
  'property.delete.any',
  'property.verify',
  'property.moderate',
  'user.read',
  'user.manage',
  'user.assign_role',
  'user.assign_privileged_role',
  'admin.dashboard',
  'admin.audit.read',
  'admin.settings.manage',
  'admin.notifications.read',
  'moderation.report.read',
  'moderation.report.resolve',
  'agency.manage',
  'agent.manage',
] as const

export type Permission = (typeof PERMISSIONS)[number]

const OWNER_PERMISSIONS: readonly Permission[] = [
  'property.create',
  'property.update.own',
  'property.delete.own',
]

const ADMIN_PERMISSIONS: readonly Permission[] = [
  'property.create',
  'property.update.any',
  'property.delete.any',
  'property.verify',
  'property.moderate',
  'user.read',
  'user.manage',
  'user.assign_role',
  'admin.dashboard',
  'admin.audit.read',
  'admin.settings.manage',
  'admin.notifications.read',
  'moderation.report.read',
  'moderation.report.resolve',
  'agency.manage',
  'agent.manage',
]

const PERMISSIONS_BY_ROLE: Record<UserRole, readonly Permission[]> = {
  buyer: [],
  renter: [],
  owner: OWNER_PERMISSIONS,
  agent: [...OWNER_PERMISSIONS, 'agent.manage'],
  agency: [...OWNER_PERMISSIONS, 'agent.manage', 'agency.manage'],
  admin: ADMIN_PERMISSIONS,
  super_admin: [...ADMIN_PERMISSIONS, 'user.assign_privileged_role'],
}

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value)
}

export function isAdminRole(role: string | null | undefined): boolean {
  return role === 'admin' || role === 'super_admin'
}

/**
 * Returns true when `actorRole` satisfies a required role. A super administrator
 * satisfies every administrative and marketplace role check.
 */
export function roleSatisfies(actorRole: string | null | undefined, requiredRole: string): boolean {
  if (!actorRole) return false
  if (actorRole === requiredRole) return true
  if (actorRole === 'super_admin' && (USER_ROLES as readonly string[]).includes(requiredRole)) {
    return requiredRole !== 'super_admin' || actorRole === requiredRole
  }
  return false
}

export function getPermissions(role: string | null | undefined): readonly Permission[] {
  if (!isUserRole(role)) return []
  return PERMISSIONS_BY_ROLE[role]
}

export function hasPermission(role: string | null | undefined, permission: Permission): boolean {
  return getPermissions(role).includes(permission)
}

export function hasAnyPermission(role: string | null | undefined, permissions: readonly Permission[]): boolean {
  const granted = getPermissions(role)
  return permissions.some((permission) => granted.includes(permission))
}

/** Roles an actor is allowed to assign to another account. */
export function assignableRoles(actorRole: string | null | undefined): UserRole[] {
  if (actorRole === 'super_admin') return [...USER_ROLES]
  if (actorRole === 'admin') return ['buyer', 'renter', 'owner', 'agent', 'agency']
  return []
}

/**
 * Guards against privilege escalation: an administrator may not grant a role
 * they cannot assign, and nobody may modify a super administrator unless they
 * are themselves a super administrator.
 */
export function canAssignRole(actorRole: string | null | undefined, targetRole: unknown): targetRole is UserRole {
  if (!isUserRole(targetRole)) return false
  return assignableRoles(actorRole).includes(targetRole)
}

export function canManageAccount(
  actor: { id: string; role: string },
  target: { id: string; role: string }
): boolean {
  if (actor.id === target.id) return false
  if (target.role === 'super_admin') return actor.role === 'super_admin'
  if (actor.role === 'super_admin') return true
  if (actor.role === 'admin') return !isAdminRole(target.role)
  return false
}
