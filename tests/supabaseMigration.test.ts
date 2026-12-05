import assert from 'node:assert/strict'
import test from 'node:test'
import { checkSupabaseReachability } from '../server/db/supabaseClient'
import { supabaseMigrationService } from '../server/services/supabaseMigrationService'

test('a rejected Supabase API key is reported as disconnected', async () => {
  const previousUrl = process.env.VITE_SUPABASE_URL
  const previousKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const previousServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const previousFetch = globalThis.fetch

  process.env.VITE_SUPABASE_URL = 'https://test-project.supabase.co'
  process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test_key'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'
  globalThis.fetch = async () => new Response('Unauthorized', { status: 401 })

  try {
    assert.equal(await checkSupabaseReachability(), false)

    const status = await supabaseMigrationService.getStatus()
    assert.equal(status.connected, false)
    assert.match(status.message, /HTTP 401/)
    assert.deepEqual(status.tables, {})
    assert.equal('keyPreview' in status, false)
  } finally {
    globalThis.fetch = previousFetch
    if (previousUrl === undefined) delete process.env.VITE_SUPABASE_URL
    else process.env.VITE_SUPABASE_URL = previousUrl
    if (previousKey === undefined) delete process.env.VITE_SUPABASE_PUBLISHABLE_KEY
    else process.env.VITE_SUPABASE_PUBLISHABLE_KEY = previousKey
    if (previousServiceKey === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY
    else process.env.SUPABASE_SERVICE_ROLE_KEY = previousServiceKey
  }
})
