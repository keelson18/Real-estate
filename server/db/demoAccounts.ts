/**
 * Fixed demonstration accounts.
 *
 * These are the only accounts that may be auto-provisioned at sign-in. They exist
 * so the documented demo credentials on the sign-in screen keep working without
 * granting privileges to arbitrary email addresses.
 */
export interface DemoAccount {
  id: string
  name: string
  role: 'buyer' | 'owner' | 'admin'
  phone: string
}

export const DEMO_ACCOUNTS: Record<string, DemoAccount> = {
  'buyer@demo.com': { id: 'usr-buyer-demo', name: 'Demo Buyer', role: 'buyer', phone: '+1 555-0199' },
  'owner@demo.com': { id: 'usr-owner-demo', name: 'Demo Property Owner', role: 'owner', phone: '+1 555-0188' },
  'admin@xproperty.com': {
    id: 'usr-admin-01',
    name: 'Platform Administrator',
    role: 'admin',
    phone: '+1 555-0100',
  },
  'admin@demo.com': {
    id: 'usr-admin-01',
    name: 'Platform Administrator',
    role: 'admin',
    phone: '+1 555-0100',
  },
}

export const DEMO_ACCOUNT_PASSWORD = 'password123'
