import { supabase } from '../lib/supabase'

/**
 * API client
 * 
 * Provides an isolated service layer for the React application to interact with
 * the Express API (`/api/*`).
 */

async function getAuthHeader() {
  try {
    if (supabase?.auth) {
      const { data: { session } } = await supabase.auth.getSession()
      if (session?.access_token) {
        return { Authorization: `Bearer ${session.access_token}` }
      }
    }
  } catch (_) {}

  // Fallback to local token stored during server authentication
  try {
    const localToken = localStorage.getItem('xprop_token')
    if (localToken) {
      return { Authorization: `Bearer ${localToken}` }
    }
  } catch (_) {}

  return {}
}

async function request(endpoint, options = {}) {
  const authHeaders = await getAuthHeader()
  const headers = {
    'Content-Type': 'application/json',
    ...authHeaders,
    ...(options.headers || {}),
  }

  const url = endpoint.startsWith('http') ? endpoint : `/api${endpoint}`
  const response = await fetch(url, {
    ...options,
    headers,
  })

  let payload = {}
  try {
    payload = await response.json()
  } catch (_) {
    payload = { success: response.ok }
  }

  if (response.status === 401) {
    // Stale or revoked credentials: drop the cached session so the UI can re-authenticate
    try {
      localStorage.removeItem('xprop_user')
      localStorage.removeItem('xprop_token')
      window.dispatchEvent(new CustomEvent('xprop:unauthorized'))
    } catch (_) {}
  }

  if (!response.ok) {
    const errorMsg = payload?.error || `HTTP ${response.status}: Request failed`
    const error = new Error(errorMsg)
    error.code = payload?.code || 'REQUEST_FAILED'
    error.status = response.status
    throw error
  }

  return payload
}

// 1. Properties Service
export const propertiesApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, val]) => {
      if (val !== undefined && val !== null && val !== '') {
        query.append(key, String(val))
      }
    })
    const res = await request(`/properties?${query.toString()}`)
    return res.data || []
  },

  getById: async (id, recordView = false) => {
    const res = await request(`/properties/${id}?recordView=${recordView}`)
    return res.data
  },

  create: async (data) => {
    const res = await request('/properties', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return res.data
  },

  update: async (id, data) => {
    const res = await request(`/properties/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
    return res.data
  },

  delete: async (id) => {
    return request(`/properties/${id}`, { method: 'DELETE' })
  },
}

// 2. Viewings Service
export const viewingsApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams(params).toString()
    const res = await request(`/viewings?${query}`)
    return res.data || []
  },

  create: async (data) => {
    const res = await request('/viewings', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return res.data
  },

  updateStatus: async (id, status) => {
    const res = await request(`/viewings/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    })
    return res.data
  },
}

// 3. Messages Service
export const messagesApi = {
  list: async (params = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, val]) => {
      if (val) query.append(key, String(val))
    })
    const res = await request(`/messages?${query.toString()}`)
    return res.data || []
  },

  send: async (data) => {
    const res = await request('/messages', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return res.data
  },

  markRead: async (userId, senderId) => {
    return request('/messages/mark-read', {
      method: 'POST',
      body: JSON.stringify({ userId, senderId }),
    })
  },
}

// 4. Reviews Service
export const reviewsApi = {
  getSellerReviews: async (sellerId) => {
    const res = await request(`/reviews/seller/${sellerId}`)
    return res.data || { reviews: [], avgRating: 0, totalCount: 0 }
  },

  submit: async (data) => {
    const res = await request('/reviews', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return res.data
  },
}

// 5. Favorites Service
export const favoritesApi = {
  list: async (userId) => {
    const res = await request(`/favorites${userId ? `?userId=${userId}` : ''}`)
    return res.data || []
  },

  toggle: async (userId, propertyId) => {
    const res = await request('/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify({ userId, propertyId }),
    })
    return res.data
  },
}

// 6. Profiles Service
export const profilesApi = {
  get: async (id) => {
    const res = await request(`/profiles/${id}`)
    return res.data
  },

  update: async (id, data) => {
    const res = await request(`/profiles/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    })
    return res.data
  },

  list: async () => {
    const res = await request('/profiles')
    return res.data || []
  },
}

// 7. Admin Service
export const adminApi = {
  getStats: async () => {
    const res = await request('/admin/stats')
    return res.data
  },

  verifyProperty: async (id, isVerified) => {
    const res = await request(`/admin/properties/${id}/verify`, {
      method: 'PATCH',
      body: JSON.stringify({ isVerified }),
    })
    return res.data
  },

  updateUserRole: async (userId, role) => {
    const res = await request(`/admin/users/${userId}/role`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    })
    return res.data
  },

  getAuditLogs: async () => {
    const res = await request('/admin/audit-logs')
    return res.data || []
  },

  getNotificationLogs: async () => {
    const res = await request('/admin/notification-logs')
    return res.data || []
  },

  getSettings: async () => {
    const res = await request('/admin/settings')
    return res.data || []
  },

  updateSetting: async (key, value) => {
    const res = await request(`/admin/settings/${key}`, {
      method: 'PATCH',
      body: JSON.stringify({ value }),
    })
    return res.data
  },

  getSystemStatus: async () => {
    const res = await request('/admin/system-status')
    return res.data
  },

  getSupabaseStatus: async () => {
    const res = await request('/admin/supabase/status')
    return res.data
  },

  migrateSupabase: async () => {
    const res = await request('/admin/supabase/migrate', {
      method: 'POST',
    })
    return res.data
  },
}

// 8b. Public marketplace aggregates
export const statsApi = {
  getPublicStats: async () => {
    const res = await request('/stats/public')
    return res.data
  },
}

// 9. Authentication & Email OTP Verification Service
export const authApi = {
  login: async ({ email, password }) => {
    const res = await request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    })
    return res.data
  },

  getMe: async () => {
    const res = await request('/auth/me')
    return res.data
  },

  sendOtp: async ({ email, name, purpose = 'registration' }) => {
    const res = await request('/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ email, name, purpose }),
    })
    return res.data
  },

  verifyOtp: async ({ email, code }) => {
    const res = await request('/auth/verify-otp', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    })
    return res.data
  },

  finalizeRegistration: async (data) => {
    const res = await request('/auth/finalize-registration', {
      method: 'POST',
      body: JSON.stringify(data),
    })
    return res.data
  },

  resetPassword: async ({ email, newPassword, token }) => {
    const res = await request('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, newPassword, token }),
    })
    return res.data
  },

  changeEmail: async ({ newEmail, token }) => {
    const res = await request('/auth/change-email', {
      method: 'POST',
      body: JSON.stringify({ newEmail, token }),
    })
    return res.data
  },

  changePassword: async ({ currentPassword, newPassword }) => {
    const res = await request('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    })
    return res.data
  },
}

