import './setup'
import test, { before, after, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  startTestServer,
  api,
  loginAs,
  TEST_ADMIN,
  TEST_BUYER,
  TEST_RENTER,
  TEST_AGENT,
  TEST_SUPER_ADMIN,
} from './helpers'
import {
  assignableRoles,
  canAssignRole,
  hasPermission,
  roleSatisfies,
} from '../server/config/roles'
import { isValidGhanaPostGps } from '../server/config/referenceData'

let server: Awaited<ReturnType<typeof startTestServer>>
let adminToken: string
let buyerToken: string
let renterToken: string
let agentToken: string
let superAdminToken: string

const GHANA_PROPERTY = {
  title: 'Furnished Two Bedroom Apartment in East Legon',
  description: 'Serviced apartment close to schools and shopping.',
  price: 6500,
  transaction_type: 'rent',
  property_type: 'apartment',
  city: 'Accra',
  area: 'East Legon',
  region: 'Greater Accra',
  gps_address: 'GA-184-6204',
  latitude: 5.635,
  longitude: -0.153,
  size: 120,
  area_unit: 'sqm',
  rooms: 2,
  bathrooms: 2,
  amenities: ['car_park', 'security'],
  rental_frequency: 'monthly',
  currency: 'GHS',
  images: [],
}

before(async () => {
  server = await startTestServer()
  adminToken = (await loginAs(server.baseUrl, TEST_ADMIN.email, TEST_ADMIN.password)).token!
  buyerToken = (await loginAs(server.baseUrl, TEST_BUYER.email, TEST_BUYER.password)).token!
  renterToken = (await loginAs(server.baseUrl, TEST_RENTER.email, TEST_RENTER.password)).token!
  agentToken = (await loginAs(server.baseUrl, TEST_AGENT.email, TEST_AGENT.password)).token!
  superAdminToken = (await loginAs(server.baseUrl, TEST_SUPER_ADMIN.email, TEST_SUPER_ADMIN.password)).token!
})

after(async () => {
  await server.close()
})

describe('Role and permission model', () => {
  test('super administrators satisfy administrative role checks', () => {
    assert.equal(roleSatisfies('super_admin', 'admin'), true)
    assert.equal(roleSatisfies('super_admin', 'super_admin'), true)
    assert.equal(roleSatisfies('admin', 'super_admin'), false)
    assert.equal(hasPermission('super_admin', 'admin.settings.manage'), true)
    assert.equal(hasPermission('buyer', 'admin.settings.manage'), false)
    assert.equal(hasPermission('agent', 'property.create'), true)
    assert.equal(hasPermission('renter', 'property.create'), false)
  })

  test('administrators cannot assign privileged roles', () => {
    assert.equal(canAssignRole('admin', 'agency'), true)
    assert.equal(canAssignRole('admin', 'super_admin'), false)
    assert.equal(canAssignRole('super_admin', 'super_admin'), true)
    assert.deepEqual(assignableRoles('buyer'), [])
  })

  test('GhanaPost GPS addresses are validated by format', () => {
    assert.equal(isValidGhanaPostGps('GA-184-6204'), true)
    assert.equal(isValidGhanaPostGps('ga-184-6204'), true)
    assert.equal(isValidGhanaPostGps('ACCRA-184-6204'), false)
    assert.equal(isValidGhanaPostGps('GA-18-6204'), false)
  })
})

describe('Ghana-first reference data', () => {
  test('public config exposes localization defaults and regions', async () => {
    const res = await api(server.baseUrl, '/api/config/reference')
    assert.equal(res.status, 200)
    assert.equal(res.body.data.defaultCurrency, 'GHS')
    assert.deepEqual(res.body.data.currencies, ['GHS'])
    assert.equal(res.body.data.country, 'GH')
    assert.ok(res.body.data.regions.some((region: { name: string }) => region.name === 'Greater Accra'))
    assert.ok(res.body.data.propertyTypes.includes('mixed_use'))
    assert.ok(res.body.data.transactionTypes.includes('short_let'))
    assert.ok(res.body.data.rentalFrequencies.includes('monthly'))
    assert.ok(res.body.data.roles.includes('super_admin'))
    assert.ok(!res.body.data.selfSignupRoles.includes('admin'))
  })
})

describe('Ghana-first listings', () => {
  let createdId = ''

  test('agents can publish listings with GhanaPost GPS details', async () => {
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: agentToken,
      body: GHANA_PROPERTY,
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.owner_id, 'usr-agent-01')
    assert.equal(res.body.data.currency, 'GHS')
    assert.equal(res.body.data.rental_frequency, 'monthly')
    assert.equal(res.body.data.region, 'Greater Accra')
    assert.equal(res.body.data.gps_address, 'GA-184-6204')
    assert.equal(res.body.data.area_unit, 'sqm')
    createdId = res.body.data.id
  })

  test('currency and rental frequency receive safe server defaults', async () => {
    const { currency: _currency, rental_frequency: _frequency, ...rest } = GHANA_PROPERTY
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: agentToken,
      body: { ...rest, title: 'Defaulted Listing' },
    })

    assert.equal(res.status, 201)
    assert.equal(res.body.data.currency, 'GHS')
    assert.equal(res.body.data.rental_frequency, 'monthly')
  })

  test('renters cannot publish listings', async () => {
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: renterToken,
      body: { ...GHANA_PROPERTY, title: 'Renter Listing Attempt' },
    })
    assert.equal(res.status, 403)
  })

  test('invalid GhanaPost GPS addresses are rejected', async () => {
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: agentToken,
      body: { ...GHANA_PROPERTY, title: 'Bad GPS Listing', gps_address: 'NOT-A-GPS' },
    })
    assert.equal(res.status, 400)
    assert.match(res.body.error, /GhanaPost GPS/)
  })

  test('unsupported currencies and rental frequencies are rejected', async () => {
    const badCurrency = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: agentToken,
      body: { ...GHANA_PROPERTY, title: 'Bad Currency', currency: 'XYZ' },
    })
    assert.equal(badCurrency.status, 400)

    const badFrequency = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: agentToken,
      body: { ...GHANA_PROPERTY, title: 'Bad Frequency', rental_frequency: 'hourly' },
    })
    assert.equal(badFrequency.status, 400)
  })

  test('invalid coordinates are rejected', async () => {
    const res = await api(server.baseUrl, '/api/properties', {
      method: 'POST',
      token: agentToken,
      body: { ...GHANA_PROPERTY, title: 'Bad Coordinates', latitude: 200 },
    })
    assert.equal(res.status, 400)
  })

  test('paginated search returns server-side pagination metadata', async () => {
    const res = await api(server.baseUrl, '/api/properties?page=1&pageSize=2')
    assert.equal(res.status, 200)
    assert.ok(Array.isArray(res.body.data))
    assert.ok(res.body.data.length <= 2)
    assert.equal(res.body.pagination.page, 1)
    assert.equal(res.body.pagination.pageSize, 2)
    assert.equal(typeof res.body.pagination.total, 'number')
    assert.ok(res.body.pagination.total >= 1)
  })

  test('created listing can be filtered by region', async () => {
    const res = await api(server.baseUrl, '/api/properties?region=Greater%20Accra')
    assert.equal(res.status, 200)
    assert.ok(res.body.data.every((property: { region?: string }) => property.region === 'Greater Accra'))
    assert.ok(res.body.data.some((property: { id: string }) => property.id === createdId))
  })
})

describe('Privilege escalation protections', () => {
  test('administrators cannot grant the super administrator role', async () => {
    const res = await api(server.baseUrl, '/api/admin/users/usr-renter-01/role', {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'super_admin' },
    })
    assert.equal(res.status, 403)
    assert.equal(res.body.code, 'ROLE_ASSIGNMENT_FORBIDDEN')
  })

  test('administrators can grant the agency role', async () => {
    const res = await api(server.baseUrl, '/api/admin/users/usr-renter-01/role', {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'agency' },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.data.role, 'agency')
  })

  test('super administrators can access administrative endpoints', async () => {
    const res = await api(server.baseUrl, '/api/admin/stats', { token: superAdminToken })
    assert.equal(res.status, 200)
    assert.equal(typeof res.body.data.totalProperties, 'number')
  })

  test('super administrators may assign privileged roles', async () => {
    const res = await api(server.baseUrl, '/api/admin/users/usr-agent-01/role', {
      method: 'PATCH',
      token: superAdminToken,
      body: { role: 'admin' },
    })
    assert.equal(res.status, 200)
    assert.equal(res.body.data.role, 'admin')
  })

  test('administrators cannot demote a super administrator', async () => {
    const res = await api(server.baseUrl, '/api/admin/users/usr-superadmin-01/role', {
      method: 'PATCH',
      token: adminToken,
      body: { role: 'buyer' },
    })
    assert.equal(res.status, 403)
  })

  test('buyers cannot read administrative audit logs', async () => {
    const res = await api(server.baseUrl, '/api/admin/audit-logs', { token: buyerToken })
    assert.equal(res.status, 403)
  })
})
