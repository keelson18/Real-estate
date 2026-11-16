import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { profilesApi, authApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const initialised = useRef(false)

  const fetchProfile = async (userId) => {
    if (!userId) return
    try {
      const data = await profilesApi.get(userId)
      if (data) {
        setProfile(data)
        return
      }
    } catch (_) {}

    if (supabase) {
      try {
        const { data: directData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle()
        if (directData) {
          setProfile(directData)
          return
        }
      } catch (_) {}
    }
  }

  const refreshProfile = async () => {
    if (user?.id) await fetchProfile(user.id)
  }

  useEffect(() => {
    let isMounted = true
    let authSubscription = null

    const restoreLocalSession = async () => {
      try {
        const savedUserStr = localStorage.getItem('xprop_user')
        const savedToken = localStorage.getItem('xprop_token')
        if (savedUserStr && savedToken) {
          const parsedUser = JSON.parse(savedUserStr)

          // Validate the cached credential with the server before trusting it
          try {
            const serverProfile = await authApi.getMe()
            if (serverProfile) {
              if (!isMounted) return
              setUser(parsedUser)
              setProfile(serverProfile)
              return
            }
          } catch (err) {
            if (err?.status === 401 || err?.status === 403) {
              localStorage.removeItem('xprop_user')
              localStorage.removeItem('xprop_token')
              return
            }
            // Network failure: keep the cached session and retry later
          }

          if (isMounted) {
            setUser(parsedUser)
            await fetchProfile(parsedUser.id)
          }
        }
      } catch (_) {}
    }

    if (supabase?.auth) {
      try {
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!isMounted) return
          initialised.current = true

          if (session?.user) {
            setUser(session.user)
            localStorage.setItem('xprop_user', JSON.stringify(session.user))
            if (session.access_token) {
              localStorage.setItem('xprop_token', session.access_token)
            }
            fetchProfile(session.user.id).finally(() => {
              if (isMounted) setLoading(false)
            })
          } else {
            // No Supabase session: fall back to a cached server session before clearing state
            restoreLocalSession().finally(() => {
              if (isMounted) setLoading(false)
            })
          }
        })
        authSubscription = data?.subscription
      } catch (_) {}

      // Hydrate from an existing Supabase session if the initial event has not fired
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (!isMounted || initialised.current) return
        initialised.current = true
        if (session?.user) {
          setUser(session.user)
          localStorage.setItem('xprop_user', JSON.stringify(session.user))
          if (session.access_token) {
            localStorage.setItem('xprop_token', session.access_token)
          }
          await fetchProfile(session.user.id)
        } else {
          await restoreLocalSession()
        }
        if (isMounted) setLoading(false)
      }).catch(async () => {
        if (isMounted) {
          await restoreLocalSession()
          setLoading(false)
        }
      })
    } else {
      // Supabase not available, restore local session
      restoreLocalSession().finally(() => {
        if (isMounted) setLoading(false)
      })
    }

    return () => {
      isMounted = false
      if (authSubscription?.unsubscribe) {
        try {
          authSubscription.unsubscribe()
        } catch (_) {}
      }
    }
  }, [])

  // The API client clears stale credentials on 401; mirror that in React state
  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null)
      setProfile(null)
    }
    window.addEventListener('xprop:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('xprop:unauthorized', handleUnauthorized)
  }, [])

  const signIn = async (email, password) => {
    let lastError = null

    // 1. Try Supabase Auth if client exists
    if (supabase?.auth) {
      try {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (!error && data?.user) {
          setUser(data.user)
          localStorage.setItem('xprop_user', JSON.stringify(data.user))
          if (data.session?.access_token) {
            localStorage.setItem('xprop_token', data.session.access_token)
          }
          await fetchProfile(data.user.id)
          return { error: null, user: data.user }
        }
        if (error) {
          lastError = error.message
        }
      } catch (err) {
        lastError = err?.message || 'Supabase authentication failed'
      }
    }

    // 2. Resilient fallback to server-side authentication
    try {
      const result = await authApi.login({ email, password })
      if (result?.success && result?.user) {
        setUser(result.user)
        setProfile(result.profile)
        localStorage.setItem('xprop_user', JSON.stringify(result.user))
        localStorage.setItem('xprop_token', result.token)
        return { error: null, user: result.user }
      }
    } catch (apiErr) {
      lastError = apiErr?.message || lastError || 'Invalid login credentials'
    }

    return { error: lastError || 'Failed to sign in. Please verify your credentials.' }
  }

  const signUp = async (
    email,
    password,
    name,
    phone,
    role,
    verificationToken
  ) => {
    let authUser = null
    if (supabase?.auth) {
      try {
        const { data, error } = await supabase.auth.signUp({ email, password })
        if (data?.user && !error) {
          authUser = data.user
        }
      } catch (_) {}
    }

    const userId = authUser?.id || `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`

    try {
      const regResult = await authApi.finalizeRegistration({
        email,
        name,
        phone,
        role,
        password,
        verificationToken,
      })
      if (regResult?.profile) {
        setProfile(regResult.profile)
      }
    } catch (_) {
      try {
        await profilesApi.update(userId, {
          name,
          email,
          phone,
          role,
          is_verified: true,
          email_verified: true,
        })
      } catch (__) {
        if (supabase) {
          try {
            await supabase.from('profiles').upsert({
              id: userId,
              name,
              email,
              phone,
              role,
              is_verified: true,
              email_verified: true,
            })
          } catch (___) {}
        }
      }
    }

    // Attempt automatic login
    const loginResult = await signIn(email, password)
    return { error: loginResult.error, user: loginResult.user || authUser }
  }

  const signOut = async () => {
    if (supabase?.auth) {
      try {
        await supabase.auth.signOut()
      } catch (_) {}
    }
    localStorage.removeItem('xprop_user')
    localStorage.removeItem('xprop_token')
    setUser(null)
    setProfile(null)
  }

  const updateCurrentUserEmail = (newEmail) => {
    if (user) {
      const updatedUser = { ...user, email: newEmail }
      setUser(updatedUser)
      localStorage.setItem('xprop_user', JSON.stringify(updatedUser))
    }
    if (profile) {
      setProfile(prev => prev ? { ...prev, email: newEmail, email_verified: true } : null)
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signUp, signOut, refreshProfile, updateCurrentUserEmail }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}

