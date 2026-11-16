import crypto from 'node:crypto'

const HASH_PREFIX = 'scrypt'
const KEY_LENGTH = 64
const SALT_BYTES = 16

/**
 * Hashes a plaintext password using scrypt with a random per-password salt.
 * Format: scrypt$<saltHex>$<hashHex>
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(SALT_BYTES).toString('hex')
  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex')
  return `${HASH_PREFIX}$${salt}$${derived}`
}

export function isHashedPassword(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(`${HASH_PREFIX}$`)
}

/**
 * Constant-time verification of a plaintext password against a stored hash.
 * Legacy plaintext records (if any have not been migrated) are still compared
 * in constant time so previously provisioned accounts keep working.
 */
export function verifyPasswordHash(password: string, stored: string | undefined | null): boolean {
  if (!password || !stored) return false

  if (!isHashedPassword(stored)) {
    return timingSafeEqual(password, stored)
  }

  const [, salt, expected] = stored.split('$')
  if (!salt || !expected) return false

  const derived = crypto.scryptSync(password, salt, KEY_LENGTH).toString('hex')
  return timingSafeEqual(derived, expected)
}

function timingSafeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a)
  const bBuf = Buffer.from(b)
  if (aBuf.length !== bBuf.length) {
    // Still perform a comparison to keep timing consistent
    crypto.timingSafeEqual(aBuf, aBuf)
    return false
  }
  return crypto.timingSafeEqual(aBuf, bBuf)
}
