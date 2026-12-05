import './setup'
import test, { before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import type { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { startTestServer, api } from './helpers'
import { hashPassword, verifyPasswordHash } from '../server/utils/password'
import { issueSessionToken, verifySessionToken } from '../server/services/tokenService'
import { rateLimit } from '../server/middleware/rateLimit'
import { dataStore } from '../server/db/dataStore'

let server: Awaited<ReturnType<typeof startTestServer>>

before(async () => {
  server = await startTestServer()
})

after(async () => {
  await server.close()
})

describe('Password hashing', () => {
  test('hashes are salted, verifiable and never stored as plaintext', () => {
    const first = hashPassword('password123')
    const second = hashPassword('password123')

    assert.notEqual(first, second)
    assert.ok(first.startsWith('scrypt$'))
    assert.equal(verifyPasswordHash('password123', first), true)
    assert.equal(verifyPasswordHash('wrong-password', first), false)
    assert.equal(verifyPasswordHash('password123', null), false)
  })

  test('unknown accounts no longer match the legacy default password', async () => {
    assert.equal(await dataStore.verifyPassword('nobody@example.test', 'password123'), false)
  })

  test('test fixture credentials remain available to the isolated test adapter', async () => {
    assert.equal(await dataStore.verifyPassword('admin@xproperty.com', 'password123'), true)
  })
})

describe('Session tokens', () => {
  test('issued tokens verify and preserve the identity claims', () => {
    const token = issueSessionToken({ id: 'usr-1', email: 'a@b.test', name: 'A', role: 'owner' })
    const payload = verifySessionToken(token)

    assert.ok(payload)
    assert.equal(payload!.id, 'usr-1')
    assert.equal(payload!.role, 'owner')
  })

  test('expired tokens are rejected', async () => {
    const token = issueSessionToken({ id: 'usr-1', email: 'a@b.test', name: 'A', role: 'buyer' }, 1)
    await new Promise((resolve) => setTimeout(resolve, 10))
    assert.equal(verifySessionToken(token), null)
  })

  test('tampered tokens are rejected', () => {
    const token = issueSessionToken({ id: 'usr-1', email: 'a@b.test', name: 'A', role: 'buyer' })
    const [version, payload, signature] = token.split('.')
    const forgedPayload = Buffer.from(
      JSON.stringify({ id: 'usr-1', email: 'a@b.test', name: 'A', role: 'admin', issuedAt: 0, expiresAt: Date.now() + 1000 })
    ).toString('base64url')

    assert.equal(verifySessionToken(`${version}.${forgedPayload}.${signature}`), null)
  })
})

describe('Supabase Auth ownership', () => {
  test('legacy server OTP, registration and password routes are no longer exposed', async () => {
    for (const [path, method] of [
      ['/api/auth/send-otp', 'POST'],
      ['/api/auth/verify-otp', 'POST'],
      ['/api/auth/finalize-registration', 'POST'],
      ['/api/auth/reset-password', 'POST'],
      ['/api/auth/change-email', 'POST'],
      ['/api/auth/change-password', 'POST'],
    ] as const) {
      const response = await api(server.baseUrl, path, { method, body: {} })
      assert.equal(response.status, 404, `${method} ${path} should be removed`)
    }
  })
})
describe('Rate limiting', () => {
  test('repeated requests are throttled with 429 after the configured maximum', async () => {
    const app = express()
    app.use(rateLimit({ windowMs: 60_000, max: 2, keyPrefix: 'test' }))
    app.get('/limited', (req, res) => res.json({ ok: true }))

    const httpServer: Server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s))
    })
    const { port } = httpServer.address() as AddressInfo
    const url = `http://127.0.0.1:${port}/limited`

    try {
      const statuses: number[] = []
      for (let i = 0; i < 3; i++) {
        const res = await fetch(url)
        statuses.push(res.status)
      }
      assert.deepEqual(statuses, [200, 200, 429])
    } finally {
      await new Promise((resolve) => httpServer.close(() => resolve(undefined)))
    }
  })
})
