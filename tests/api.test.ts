import './setup'
import test, { before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import { startTestServer, api, loginAs, TEST_ADMIN, TEST_BUYER, TEST_OWNER } from './helpers'

let server: Awaited<ReturnType<typeof startTestServer>>
let adminToken: string
let buyerToken: string
let ownerToken: string

const NEW_PROPERTY = {
  title: 'Regression Test Villa',
  description: 'Created by the automated authorization tests',
  price: 250000,
  transaction_type: 'sale',
  property_type: 'house',
  city: 'Testville',
  area: 'Test District',
  size: 1200,
  rooms: 3,
  images: ['https://example.com/house.jpg'],
}

before(async () => {
  server = await startTestServer()
  adminToken = (await loginAs(server.baseUrl, TEST_ADMIN.email, TEST_ADMIN.password)).token!
  buyerToken = (await loginAs(server.baseUrl, TEST_BUYER.email, TEST_BUYER.password)).token!
  ownerToken = (await loginAs(server.baseUrl, TEST_OWNER.email, TEST_OWNER.password)).token!
})

after(async () => {
  await server.close()
})

describe('Public endpoints', () => {
  test('health check responds', async () => {
    const res = await api(server.baseUrl, '/api/health')
    assert.equal(res.status, 200)
    assert.equal(res.body.status, 'ok')
  })

  test('cross-origin access is disabled unless an allow-list is configured', async () => {
    const response = await fetch(`${server.baseUrl}/api/health`, {
      headers: { Origin: 'https://untrusted.example' },
    })
    assert.equal(response.headers.get('access-control-allow-origin'), null)
  })

  test('public listings and stats are readable without a session', async () => {
    const listings = await api(server.baseUrl, '/api/properties?status=available')
    assert.equal(listings.status, 200)
    assert.ok(Array.isArray(listings.body.data))

    const stats = await api(server.baseUrl, '/api/stats/public')
    assert.equal(stats.status, 200)
    assert.ok(stats.body.data.totalProperties >= 1)
    assert.equal(typeof stats.body.data.totalUsers, 'number')
    // Sensitive administrative counters must not be exposed here
    assert.equal(stats.body.data.pendingProperties, undefined)
  })

  test('unknown API routes return JSON 404', async () => {
    const res = await api(server.baseUrl, '/api/does-not-exist')
    assert.equal(res.status, 404)
    assert.equal(res.body.code, 'ROUTE_NOT_FOUND')
  })
})

describe('Authentication', () => {
  test('unknown accounts can no longer sign in with the fixture default password', async () => {
    const res = await loginAs(server.baseUrl, 'attacker-admin@evil.test', 'password123')
    assert.equal(res.status, 401)
  })

  test('forged unsigned base64 token is rejected', async () => {
    const forged = Buffer.from(
      JSON.stringify({ id: 'usr-admin-01', email: 'admin@xproperty.com', name: 'X', role: 'admin' })
    ).toString('base64')

    const res = await api(server.baseUrl, '/api/auth/me', { token: forged })
    assert.equal(res.status, 401)
    assert.equal(res.body.code, 'SESSION_INVALID')
  })

  test('test fixture accounts still authenticate and receive signed tokens', async () => {
    const res = await loginAs(server.baseUrl, TEST_ADMIN.email, TEST_ADMIN.password)
    assert.equal(res.status, 200)
    assert.equal(res.profile.role, 'admin')
    assert.equal(res.token!.split('.').length, 3)

    const me = await api(server.baseUrl, '/api/auth/me', { token: res.token })
    assert.equal(me.status, 200)
    assert.equal(me.body.data.id, 'usr-admin-01')
  })

  test('wrong password is rejected', async () => {
    const res = await loginAs(server.baseUrl, TEST_BUYER.email, 'not-the-password')
    assert.equal(res.status, 401)
  })
})

describe('Administrative authorization', () => {
  test('anonymous access to admin endpoints is rejected', async () => {
    for (const path of ['/api/admin/stats', '/api/admin/audit-logs', '/api/profiles']) {
      const res = await api(server.baseUrl, path)
      assert.equal(res.status, 401, `${path} should require authentication`)
    }
  })

  test('non-admin roles are forbidden from admin endpoints', async () => {
    const res = await api(server.baseUrl, '/api/admin/stats', { token: buyerToken })
    assert.equal(res.status, 403)
    assert.equal(res.body.code, 'FORBIDDEN')
  })

  test('admins can read dashboard statistics', async () => {
    const res = await api(server.baseUrl, '/api/admin/stats', { token: adminToken })
    assert.equal(res.status, 200)

    const data = res.body.data
    assert.equal(typeof data.totalProperties, 'number')
    assert.equal(typeof data.availableProperties, 'number')
    assert.equal(typeof data.activeUsers, 'number')
    assert.equal(typeof data.suspendedUsers, 'number')
    assert.equal(typeof data.totalMessages, 'number')
    assert.equal(typeof data.pendingViewings, 'number')
    assert.equal(typeof data.failedNotifications, 'number')
  })

  test('system status is admin-only and reports server facts', async () => {
    assert.equal((await api(server.baseUrl, '/api/admin/system-status')).status, 401)
    assert.equal(
      (await api(server.baseUrl, '/api/admin/system-status', { token: buyerToken })).status,
      403
    )

    const res = await api(server.baseUrl, '/api/admin/system-status', { token: adminToken })
    assert.equal(res.status, 200)

    const status = res.body.data
    assert.ok(['local', 'supabase'].includes(status.dataStore.mode))
    assert.equal(typeof status.dataStore.remoteConfigured, 'boolean')
    assert.equal(status.email.provider, 'supabase-auth')
    assert.equal(status.auth.provider, 'Supabase Auth')
    assert.equal(typeof status.runtime.uptimeSeconds, 'number')
    assert.equal(typeof status.records.properties, 'number')
    // Secrets must never be echoed back
    assert.equal(status.auth.signingSecret, undefined)
    assert.equal(JSON.stringify(status).includes('AUTH_TOKEN_SECRET'), false)
  })

  test('settings expose server metadata and reject invalid values', async () => {
    const list = await api(server.baseUrl, '/api/admin/settings', { token: adminToken })
    assert.equal(list.status, 200)

    const autoVerify = list.body.data.find((setting: any) => setting.key === 'auto_verify_listings')
    assert.ok(autoVerify)
    assert.equal(autoVerify.type, 'boolean')
    assert.equal(autoVerify.label, 'Auto-verify new listings')
    assert.equal(typeof autoVerify.effect, 'string')

    const tooLarge = await api(server.baseUrl, '/api/admin/settings/max_images_per_listing', {
      method: 'PATCH',
      token: adminToken,
      body: { value: 999 },
    })
    assert.equal(tooLarge.status, 400)
    assert.equal(tooLarge.body.code, 'INVALID_SETTING_VALUE')

    const unknown = await api(server.baseUrl, '/api/admin/settings/not_a_setting', {
      method: 'PATCH',
      token: adminToken,
      body: { value: true },
    })
    assert.equal(unknown.status, 400)
    assert.equal(unknown.body.code, 'UNKNOWN_SETTING')
  })

  test('the image limit setting is enforced when listings are saved', async () => {
    const limitResponse = await api(server.baseUrl, '/api/admin/settings/max_images_per_listing', {
      method: 'PATCH',
      token: adminToken,
      body: { value: 2 },
    })
    assert.equal(limitResponse.status, 200)
    assert.equal(limitResponse.body.data.value, 2)

    try {
      const created = await api(server.baseUrl, '/api/properties', {
        method: 'POST',
        token: ownerToken,
        body: {
          ...NEW_PROPERTY,
          title: 'Image Limit Property',
          images: ['https://example.com/a.jpg', 'https://example.com/b.jpg', 'https://example.com/c.jpg'],
        },
      })
      assert.equal(created.status, 201)
      assert.equal(created.body.data.images.length, 2)
    } finally {
      await api(server.baseUrl, '/api/admin/settings/max_images_per_listing', {
        method: 'PATCH',
        token: adminToken,
        body: { value: 12 },
      })
    }
  })
})

describe('Property lifecycle and ownership', () => {
  let createdId = ''

  test('anonymous listing creation is rejected', async () => {
    const res = await api(server.baseUrl, '/api/properties', { method: 'POST', body: NEW_PROPERTY })
    assert.equal(res.status, 401)
  })

  test('buyers cannot create listings', async () => {
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: buyerToken,
      body: NEW_PROPERTY,
    })
    assert.equal(res.status, 403)
  })

  test('owners can create listings and ownership cannot be forged', async () => {
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: ownerToken,
      body: { ...NEW_PROPERTY, owner_id: 'usr-admin-01', is_verified: true, status: 'sold' },
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.owner_id, 'usr-owner-test')
    assert.equal(res.body.data.is_verified, false)
    assert.equal(res.body.data.status, 'available')
    createdId = res.body.data.id
  })

  test('tampered session tokens cannot modify listings', async () => {
    const res = await api(server.baseUrl, `/api/properties/${createdId}`, {
      method: 'PATCH',
      token: buyerToken.replace(/.$/, 'x'),
      body: { price: 1 },
    })
    assert.equal(res.status, 401)
  })

  test('owners cannot self-verify their listing', async () => {
    const res = await api(server.baseUrl, `/api/properties/${createdId}`, {
      method: 'PATCH',
      token: ownerToken,
      body: { is_verified: true, price: 260000 },
    })

    assert.equal(res.status, 200)
    assert.equal(res.body.data.is_verified, false)
    assert.equal(res.body.data.price, 260000)
  })

  test('admins can verify listings', async () => {
    const res = await api(server.baseUrl, `/api/admin/properties/${createdId}/verify`, {
      method: 'PATCH',
      token: adminToken,
      body: { isVerified: true },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.data.is_verified, true)
  })

  test('owners can delete their own listing; anonymous deletes are rejected', async () => {
    const anon = await api(server.baseUrl, `/api/properties/${createdId}`, { method: 'DELETE' })
    assert.equal(anon.status, 401)

    const res = await api(server.baseUrl, `/api/properties/${createdId}`, {
      method: 'DELETE',
      token: ownerToken,
    })
    assert.equal(res.status, 200)
  })
})

describe('Viewings, messages, favorites and reviews', () => {
  let propertyId = ''
  let viewingId = ''

  before(async () => {
    const created = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: ownerToken,
      body: { ...NEW_PROPERTY, title: 'Viewing Flow Property' },
    })
    propertyId = created.body.data.id
  })

  test('viewings require authentication', async () => {
    const res = await api(server.baseUrl, '/api/viewings?userId=usr-admin-01&role=owner')
    assert.equal(res.status, 401)
  })

  test('buyers cannot list another user viewings via query parameters', async () => {
    const res = await api(server.baseUrl, '/api/viewings?userId=usr-owner-01&role=owner', {
      token: buyerToken,
    })
    assert.equal(res.status, 200)
    assert.deepEqual(res.body.data, [])
  })

  test('spoofed requester identity is rejected', async () => {
    const spoofed = await api(server.baseUrl, '/api/viewings', {
      method: 'POST',
      token: buyerToken,
      body: { property_id: propertyId, user_id: 'usr-admin-01', requested_date: '2026-12-01' },
    })
    assert.equal(spoofed.status, 400)
    assert.equal(spoofed.body.code, 'IDENTITY_MISMATCH')
  })

  test('buyer requests a viewing and the property owner accepts it', async () => {
    const created = await api(server.baseUrl, '/api/viewings', {
      method: 'POST',
      token: buyerToken,
      body: {
        property_id: propertyId,
        requested_date: '2026-12-01',
      },
    })
    assert.equal(created.status, 201)
    assert.equal(created.body.data.user_id, 'usr-buyer-test')
    viewingId = created.body.data.id

    const accepted = await api(server.baseUrl, `/api/viewings/${viewingId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'accepted' },
    })
    assert.equal(accepted.status, 200)
    assert.equal(accepted.body.data.status, 'accepted')
  })

  test('buyers cannot change the status of a viewing they do not own the property for', async () => {
    const res = await api(server.baseUrl, `/api/viewings/${viewingId}/status`, {
      method: 'PATCH',
      token: buyerToken,
      body: { status: 'accepted' },
    })
    assert.equal(res.status, 403)
  })

  test('invalid viewing status is rejected', async () => {
    const res = await api(server.baseUrl, `/api/viewings/${viewingId}/status`, {
      method: 'PATCH',
      token: ownerToken,
      body: { status: 'whatever' },
    })
    assert.equal(res.status, 400)
  })

  test('messages require authentication and cannot be spoofed', async () => {
    const anon = await api(server.baseUrl, '/api/messages?userId=usr-owner-01')
    assert.equal(anon.status, 401)

    const sent = await api(server.baseUrl, '/api/messages', {
      method: 'POST',
      token: buyerToken,
      body: {
        receiver_id: 'usr-owner-01',
        sender_id: 'usr-owner-01',
        content: 'Is this property still available?',
      },
    })
    assert.equal(sent.status, 201)
    assert.equal(sent.body.data.sender_id, 'usr-buyer-test')
  })

  test('favorites are scoped to the session user', async () => {
    const anon = await api(server.baseUrl, '/api/favorites')
    assert.equal(anon.status, 401)

    const toggled = await api(server.baseUrl, '/api/favorites/toggle', {
      method: 'POST',
      token: buyerToken,
      body: { propertyId, userId: 'usr-admin-01' },
    })
    assert.equal(toggled.status, 200)
    assert.equal(toggled.body.data.isFavorited, true)

    const list = await api(server.baseUrl, '/api/favorites', { token: buyerToken })
    assert.equal(list.status, 200)
    assert.ok(list.body.data.some((p: any) => p.id === propertyId))
  })

  test('favoriting unknown properties is rejected', async () => {
    const res = await api(server.baseUrl, '/api/favorites/toggle', {
      method: 'POST',
      token: buyerToken,
      body: { propertyId: 'prop-does-not-exist' },
    })
    assert.equal(res.status, 404)
  })

  test('reviews accept the UI contract (reviewee_id) and block self reviews', async () => {
    const anon = await api(server.baseUrl, '/api/reviews', {
      method: 'POST',
      body: { seller_id: 'usr-owner-01', rating: 5, comment: 'Nice seller' },
    })
    assert.equal(anon.status, 401)

    const submitted = await api(server.baseUrl, '/api/reviews', {
      method: 'POST',
      token: buyerToken,
      body: { reviewee_id: 'usr-owner-01', rating: 5, comment: 'Excellent communication' },
    })
    assert.equal(submitted.status, 201)
    assert.equal(submitted.body.data.seller_id, 'usr-owner-01')
    assert.equal(submitted.body.data.reviewer_id, 'usr-buyer-test')
    assert.equal(submitted.body.data.is_verified_buyer, false)

    const selfReview = await api(server.baseUrl, '/api/reviews', {
      method: 'POST',
      token: buyerToken,
      body: { seller_id: 'usr-buyer-test', rating: 5, comment: 'Reviewing myself' },
    })
    assert.equal(selfReview.status, 400)
  })
})

describe('Profile authorization', () => {
  test('users cannot escalate their own role through a profile update', async () => {
    const res = await api(server.baseUrl, '/api/profiles/usr-buyer-test', {
      method: 'PATCH',
      token: buyerToken,
      body: { role: 'admin' },
    })
    assert.equal(res.status, 403)

    const profile = await api(server.baseUrl, '/api/profiles/usr-buyer-test', { token: buyerToken })
    assert.equal(profile.body.data.role, 'buyer')
  })

  test('users cannot read other profiles', async () => {
    const res = await api(server.baseUrl, '/api/profiles/usr-admin-01', { token: buyerToken })
    assert.equal(res.status, 403)
  })

  test('users can update their own editable profile fields', async () => {
    const res = await api(server.baseUrl, '/api/profiles/usr-buyer-test', {
      method: 'PATCH',
      token: buyerToken,
      body: { name: 'Demo Buyer Updated', phone: '+1 555-0101', ignored_field: 'x' },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.data.name, 'Demo Buyer Updated')
    assert.equal(res.body.data.ignored_field, undefined)
  })

  test('admins can manage roles and account status', async () => {
    const res = await api(server.baseUrl, '/api/profiles/usr-buyer-test', {
      method: 'PATCH',
      token: adminToken,
      body: { is_active: true },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.data.is_active, true)
  })
})
