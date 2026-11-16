import './setup'
import test, { before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import express from 'express'
import type { Server } from 'node:http'
import { AddressInfo } from 'node:net'
import { startTestServer, api, loginAs } from './helpers'
import { hashPassword, verifyPasswordHash } from '../server/utils/password'
import { issueSessionToken, verifySessionToken } from '../server/services/tokenService'
import { rateLimit } from '../server/middleware/rateLimit'
import { emailService } from '../server/services/emailService'
import { dataStore } from '../server/db/dataStore'

let server: Awaited<ReturnType<typeof startTestServer>>
const originalSendOtpEmail = emailService.sendOtpEmail.bind(emailService)

before(async () => {
  // Keep OTP flows offline and deterministic
  emailService.sendOtpEmail = async () => ({ success: true, provider: 'resend' })
  server = await startTestServer()
})

after(async () => {
  emailService.sendOtpEmail = originalSendOtpEmail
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

  test('seeded demo accounts can still authenticate', async () => {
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

describe('Registration flow', () => {
  const email = `regression-${Date.now()}@xproperty.test`

  test('verification codes are not disclosed to API clients', async () => {
    const res = await api(server.baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email, name: 'Regression User', purpose: 'registration' },
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.previewCode, undefined)
    assert.equal(res.body.data.deliveryProvider, 'resend')
  })

  test('registration requires a verified code', async () => {
    const res = await api(server.baseUrl, '/api/auth/finalize-registration', {
      method: 'POST',
      body: { email, name: 'Regression User', role: 'buyer', password: 'Secret123' },
    })
    assert.equal(res.status, 400)
    assert.equal(res.body.code, 'OTP_REQUIRED')
  })

  test('new accounts can register, verify and sign in with their own password', async () => {
    const otp = await dataStore.getLatestOtp(email)
    assert.ok(otp)

    const verified = await api(server.baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email, code: otp!.code },
    })
    assert.equal(verified.status, 200)

    const finalized = await api(server.baseUrl, '/api/auth/finalize-registration', {
      method: 'POST',
      body: {
        email,
        name: 'Regression User',
        role: 'buyer',
        password: 'Secret123',
        verificationToken: verified.body.data.token,
      },
    })
    assert.equal(finalized.status, 201)

    const signedIn = await loginAs(server.baseUrl, email, 'Secret123')
    assert.equal(signedIn.status, 200)
    assert.equal(signedIn.profile.role, 'buyer')

    const wrongPassword = await loginAs(server.baseUrl, email, 'Secret124')
    assert.equal(wrongPassword.status, 401)
  })

  test('registration cannot self-assign the admin role', async () => {
    const otherEmail = `role-escalation-${Date.now()}@xproperty.test`
    await api(server.baseUrl, '/api/auth/send-otp', {
      method: 'POST',
      body: { email: otherEmail, name: 'Escalation Attempt', purpose: 'registration' },
    })
    const otp = await dataStore.getLatestOtp(otherEmail)
    const verified = await api(server.baseUrl, '/api/auth/verify-otp', {
      method: 'POST',
      body: { email: otherEmail, code: otp!.code },
    })

    const finalized = await api(server.baseUrl, '/api/auth/finalize-registration', {
      method: 'POST',
      body: {
        email: otherEmail,
        name: 'Escalation Attempt',
        role: 'admin',
        password: 'Secret123',
        verificationToken: verified.body.data.token,
      },
    })

    assert.equal(finalized.status, 400)
    assert.equal(finalized.body.code, 'INVALID_ROLE')
  })
})

describe('Password change', () => {
  test('requires the current password and rejects anonymous callers', async () => {
    const anon = await api(server.baseUrl, '/api/auth/change-password', {
      method: 'POST',
      body: { currentPassword: 'password123', newPassword: 'BrandNew123' },
    })
    assert.equal(anon.status, 401)

    const buyer = await loginAs(server.baseUrl, 'buyer@demo.com', 'password123')
    const wrongCurrent = await api(server.baseUrl, '/api/auth/change-password', {
      method: 'POST',
      token: buyer.token,
      body: { currentPassword: 'nope', newPassword: 'BrandNew123' },
    })
    assert.equal(wrongCurrent.status, 400)
    assert.equal(wrongCurrent.body.code, 'INVALID_CURRENT_PASSWORD')
  })

  test('a valid change allows signing in with the new password', async () => {
    const buyer = await loginAs(server.baseUrl, 'buyer@demo.com', 'password123')
    const changed = await api(server.baseUrl, '/api/auth/change-password', {
      method: 'POST',
      token: buyer.token,
      body: { currentPassword: 'password123', newPassword: 'BrandNew123' },
    })
    assert.equal(changed.status, 200)

    assert.equal((await loginAs(server.baseUrl, 'buyer@demo.com', 'BrandNew123')).status, 200)
    assert.equal((await loginAs(server.baseUrl, 'buyer@demo.com', 'password123')).status, 401)

    // Restore the shared demo credential for any later process use
    const restored = await loginAs(server.baseUrl, 'buyer@demo.com', 'BrandNew123')
    await api(server.baseUrl, '/api/auth/change-password', {
      method: 'POST',
      token: restored.token,
      body: { currentPassword: 'BrandNew123', newPassword: 'password123' },
    })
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
