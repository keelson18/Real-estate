import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env first.')
}

const endpoint = new URL(supabaseUrl)
if (endpoint.protocol !== 'https:' || ['localhost', '127.0.0.1', '::1'].includes(endpoint.hostname)) {
  throw new Error('Demo accounts can only be created in a hosted HTTPS Supabase project.')
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const accounts = [
  { email: 'demo.buyer@xproperty.test', name: 'Demo Buyer', role: 'buyer' },
  { email: 'demo.renter@xproperty.test', name: 'Demo Renter', role: 'renter' },
  { email: 'demo.owner@xproperty.test', name: 'Demo Owner', role: 'owner' },
  { email: 'demo.agent@xproperty.test', name: 'Demo Agent', role: 'agent' },
  { email: 'demo.admin@xproperty.test', name: 'Demo Admin', role: 'admin' },
]

const { data: listedUsers, error: listError } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 })
if (listError) throw listError

const existingEmails = new Set((listedUsers?.users || []).map((user) => user.email?.toLowerCase()))
const conflicts = accounts.filter((account) => existingEmails.has(account.email))
if (conflicts.length) {
  throw new Error(`No demo accounts were created. These addresses already exist: ${conflicts.map((account) => account.email).join(', ')}`)
}

const createdUsers = []
const credentials = []

try {
  for (const account of accounts) {
    const password = randomBytes(24).toString('base64url')
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password,
      email_confirm: true,
      user_metadata: { name: account.name, role: account.role },
    })
    if (error) throw error
    if (!data.user) throw new Error(`Supabase did not return the created user for ${account.email}.`)

    createdUsers.push(data.user.id)

    // The signup trigger intentionally cannot grant admin from user metadata.
    // Assign the requested role through the server-only service-role client.
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .update({ role: account.role, name: account.name })
      .eq('id', data.user.id)
      .select('id')
      .maybeSingle()
    if (profileError) throw profileError
    if (!profile) throw new Error(`Profile was not created for ${account.email}. Check the Supabase signup trigger.`)

    credentials.push({ email: account.email, password, role: account.role })
  }
} catch (error) {
  await Promise.all(createdUsers.map((id) => supabase.auth.admin.deleteUser(id)))
  throw error
}

console.log('Demo accounts created. Save these credentials; passwords are shown only once.')
for (const account of credentials) {
  console.log(`${account.role}: ${account.email} | ${account.password}`)
}
