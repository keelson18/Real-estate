import './setup'
import { AddressInfo } from 'node:net'
import type { Server } from 'node:http'
import { createApp } from '../server/app'
import { dataStore } from '../server/db/dataStore'
import * as fixtures from './fixtures/seedData'

export interface TestServer {
  baseUrl: string
  close: () => Promise<void>
}

export async function startTestServer(): Promise<TestServer> {
  dataStore.prepareTestFixtures(fixtures)
  const app = createApp()
  const server: Server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s))
  })
  const { port } = server.address() as AddressInfo

  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  }
}

export interface ApiResponse<T = any> {
  status: number
  body: T
}

export async function api<T = any>(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (options.token) headers.Authorization = `Bearer ${options.token}`

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  })

  let body: any = null
  try {
    body = await response.json()
  } catch (_) {
    body = null
  }

  return { status: response.status, body }
}

export async function loginAs(baseUrl: string, email: string, password: string) {
  const res = await api(baseUrl, '/api/auth/login', { method: 'POST', body: { email, password } })
  return {
    status: res.status,
    token: res.body?.data?.token as string | undefined,
    user: res.body?.data?.user,
    profile: res.body?.data?.profile,
    body: res.body,
  }
}

export const TEST_ADMIN = { email: 'admin@xproperty.com', password: 'password123' }
export const TEST_OWNER = { email: 'owner@test.xproperty.local', password: 'password123' }
export const TEST_BUYER = { email: 'buyer@test.xproperty.local', password: 'password123' }
export const TEST_RENTER = { email: 'renter@test.xproperty.local', password: 'password123' }
export const TEST_AGENT = { email: 'agent@test.xproperty.local', password: 'password123' }
export const TEST_SUPER_ADMIN = { email: 'superadmin@test.xproperty.local', password: 'password123' }
