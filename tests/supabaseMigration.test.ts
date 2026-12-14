import assert from 'node:assert/strict'
import test from 'node:test'
import {
  checkSupabaseReachability,
  getSupabaseApiKeyHeaders,
  getSupabaseClient,
} from '../server/db/supabaseClient'
import { supabaseMigrationService } from '../server/services/supabaseMigrationService'
import { AppError } from '../server/utils/AppError'

test('a rejected Supabase API key is reported as disconnected', async () => {
  const previousUrl = process.env.VITE_SUPABASE_URL
  const previousServerUrl = process.env.SUPABASE_URL
  const previousKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const previousServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const previousFetch = globalThis.fetch
  let probeUrl = ''
  let probeHeaders: Headers | undefined

  process.env.VITE_SUPABASE_URL = 'https://test-project.supabase.co'
  process.env.SUPABASE_URL = 'https://server-project.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'sb_secret_test_key'
  globalThis.fetch = async (input, init) => {
    probeUrl = String(input)
    probeHeaders = new Headers(init?.headers)
    return new Response('Unauthorized', { status: 401 })
  }

  try {
    assert.deepEqual(getSupabaseApiKeyHeaders('sb_secret_test_key'), {
      apikey: 'sb_secret_test_key',
    })
    assert.equal(await checkSupabaseReachability(), false)
    assert.equal(probeUrl, 'https://server-project.supabase.co/rest/v1/')
    assert.equal(probeHeaders?.get('apikey'), 'sb_secret_test_key')
    assert.equal(probeHeaders?.get('authorization'), null)

    const status = await supabaseMigrationService.getStatus()
    assert.equal(status.connected, false)
    assert.match(status.message, /HTTP 401/)
    assert.deepEqual(status.tables, {})
    assert.equal('keyPreview' in status, false)

    const previousNodeEnv = process.env.NODE_ENV
    process.env.NODE_ENV = 'production'
    try {
      assert.throws(
        () => getSupabaseClient(),
        (error: unknown) =>
          error instanceof AppError &&
          error.statusCode === 503 &&
          error.code === 'SUPABASE_UNAVAILABLE' &&
          /SUPABASE_SERVICE_ROLE_KEY/.test(error.message)
      )
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV
      else process.env.NODE_ENV = previousNodeEnv
    }
  } finally {
    globalThis.fetch = previousFetch
    if (previousUrl === undefined) delete process.env.VITE_SUPABASE_URL
    else process.env.VITE_SUPABASE_URL = previousUrl
    if (previousServerUrl === undefined) delete process.env.SUPABASE_URL
    else process.env.SUPABASE_URL = previousServerUrl
    if (previousKey === undefined) delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    else process.env.VITE_SUPABASE_PUBLISHABLE_KEY = previousKey
    if (previousServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousServiceKey
  }
})
