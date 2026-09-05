import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'
import {
  initialProfiles,
  initialProperties,
  initialReviews,
  initialPlatformSettings,
  initialNotificationLogs,
  initialAuditLogs,
} from './seedData'

dotenv.config()

const SUPABASE_URL = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL
const SUPABASE_KEY = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('Error: Supabase credentials (VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY) must be defined in your .env file.')
  process.exit(1)
}

console.log('--- SUPABASE MIGRATION RUNNER ---')
console.log('Target Supabase URL:', SUPABASE_URL)
console.log('Key length:', SUPABASE_KEY.length)

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { persistSession: false },
})

async function runMigration() {
  console.log('\n1. Testing connectivity to Supabase...')
  
  const tables = [
    { name: 'profiles', data: initialProfiles },
    { 
      name: 'properties', 
      data: initialProperties.map(p => {
        const { profiles, ...rest } = p
        return rest
      }) 
    },
    { name: 'reviews', data: initialReviews },
    { name: 'platform_settings', data: initialPlatformSettings },
    { name: 'notification_logs', data: initialNotificationLogs },
    { name: 'audit_logs', data: initialAuditLogs },
  ]

  const results: Record<string, any> = {}

  for (const table of tables) {
    console.log(`\nChecking table: "${table.name}"...`)
    try {
      // 1. Try reading from table
      const { data: existing, error: readErr } = await supabase
        .from(table.name)
        .select('*')
        .limit(5)

      if (readErr) {
        console.warn(`  ❌ Read error on "${table.name}":`, readErr.message, `(Code: ${readErr.code || 'N/A'})`)
        results[table.name] = { status: 'read_failed', error: readErr.message }
        continue
      }

      console.log(`  ✅ Table "${table.name}" is accessible. Current row count sample: ${existing?.length || 0}`)

      // 2. Try upserting data
      console.log(`  Attempting to migrate ${table.data.length} records into "${table.name}"...`)
      const { data: upserted, error: writeErr } = await supabase
        .from(table.name)
        .upsert(table.data as any, { onConflict: table.name === 'platform_settings' ? 'key' : 'id' })
        .select()

      if (writeErr) {
        console.warn(`  ⚠️ Upsert notice on "${table.name}":`, writeErr.message)
        results[table.name] = { status: 'upsert_failed', error: writeErr.message, rows: existing?.length || 0 }
      } else {
        console.log(`  🎉 Successfully migrated records to "${table.name}"! Rows affected/returned: ${upserted?.length || table.data.length}`)
        results[table.name] = { status: 'success', migrated: table.data.length }
      }
    } catch (err: any) {
      console.error(`  ❌ Exception processing "${table.name}":`, err.message || err)
      results[table.name] = { status: 'exception', error: err.message || String(err) }
    }
  }

  console.log('\n========================================')
  console.log('MIGRATION SUMMARY:')
  console.log(JSON.stringify(results, null, 2))
  console.log('========================================')

  return results
}

runMigration()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Fatal error during migration:', err)
    process.exit(1)
  })
