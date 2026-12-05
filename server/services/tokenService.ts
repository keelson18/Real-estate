import crypto from 'node:crypto'
import type { UserRole } from '../config/roles'

export interface SessionTokenPayload {
  id: string
  email: string
  name: string
  role: UserRole
  issuedAt: number
  expiresAt: number
}

const TOKEN_VERSION = 'v1'
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

let cachedSecret: string | null = null

function getSecret(): string {
  if (cachedSecret) return cachedSecret

  const configured = process.env.AUTH_TOKEN_SECRET || process.env.SESSION_SECRET
  if (configured && configured.trim().length >= 16) {
    cachedSecret = configured.trim()
    return cachedSecret
  }

  cachedSecret = crypto.randomBytes(32).toString('hex')
  const level = process.env.NODE_ENV === 'production' ? 'warn' : 'log'
  console[level](
    '[Auth] AUTH_TOKEN_SECRET is not configured. Generated an ephemeral signing key; ' +
      'existing sessions are invalidated on restart. Set AUTH_TOKEN_SECRET in production.'
  )
  return cachedSecret
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, 'utf-8').toString('base64url')
}

function sign(payloadSegment: string): string {
  return crypto.createHmac('sha256', getSecret()).update(payloadSegment).digest('base64url')
}

/**
 * Issues a tamper-evident session token: v1.<payload>.<signature>
 */
export function issueSessionToken(
  user: { id: string; email: string; name: string; role: UserRole },
  ttlMs: number = SESSION_TTL_MS
): string {
  const issuedAt = Date.now()
  const payload: SessionTokenPayload = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    issuedAt,
    expiresAt: issuedAt + ttlMs,
  }

  const payloadSegment = `${TOKEN_VERSION}.${base64UrlEncode(JSON.stringify(payload))}`
  return `${payloadSegment}.${sign(payloadSegment)}`
}

/**
 * Verifies signature and expiry. Returns null for forged, malformed or expired tokens.
 */
export function verifySessionToken(token: string): SessionTokenPayload | null {
  if (!token || typeof token !== 'string') return null

  const parts = token.split('.')
  if (parts.length !== 3) return null

  const [version, payloadSegment, signature] = parts
  if (version !== TOKEN_VERSION || !payloadSegment || !signature) return null

  const expected = sign(`${version}.${payloadSegment}`)
  if (!safeEqual(signature, expected)) return null

  try {
    const payload = JSON.parse(Buffer.from(payloadSegment, 'base64url').toString('utf-8')) as SessionTokenPayload
    if (!payload?.id || !payload?.role || typeof payload.expiresAt !== 'number') return null
    if (payload.expiresAt <= Date.now()) return null
    return payload
  } catch (_) {
    return null
  }
}

function safeEqual(a: string, b: string): boolean {
  const aBuf = Buffer.from(a)
  const bBuf = Buffer.from(b)
  if (aBuf.length !== bBuf.length) return false
  return crypto.timingSafeEqual(aBuf, bBuf)
}
