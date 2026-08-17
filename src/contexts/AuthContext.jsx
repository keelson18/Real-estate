import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { profilesApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  // Prevent double-fetch: getSession fires before onAuthStateChange on cold load
  const initialised = useRef(false)

  const fetchProfile = async (userId) => {
    try {
      const data = await profilesApi.get(userId)
      if (data) {
        setProfile(data)
      } else {
        const { data: directData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle()
        setProfile(directData)
      }
    } catch (_) {
      try {
        const { data: directData } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .maybeSingle()
        setProfile(directData)
      } catch (__) {}
    }
  }

  const refreshProfile = async () => {
    if (user) await fetchProfile(user.id)
  }

  useEffect(() => {
    // Subscribe first so we don't miss events that fire before getSession resolves
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        fetchProfile(session.user.id).finally(() => setLoading(false))
      } else {
        setProfile(null)
        setLoading(false)
      }
      initialised.current = true
    })

    // Hydrate from existing session; skip if onAuthStateChange already fired
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (initialised.current) return
      setUser(session?.user ?? null)
      if (session?.user) {
        fetchProfile(session.user.id).finally(() => setLoading(false))
      } else {
        setLoading(false)
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  const signIn = async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return { error: error.message }
    return { error: null }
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
    try {
      const { data, error } = await supabase.auth.signUp({ email, password })
      if (error && !error.message?.includes('placeholder') && !error.message?.includes('Failed to fetch')) {
        return { error: error.message }
      }
      authUser = data?.user || null
    } catch (_) {}

    const userId = authUser?.id || `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`

    try {
      await authApi.finalizeRegistration({
        email,
        name,
        phone,
        role,
        verificationToken,
      })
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

    // Attempt automatic login
    try {
      await supabase.auth.signInWithPassword({ email, password })
    } catch (_) {}

    return { error: null, user: authUser }
  }

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider
      value={{ user, profile, loading, signIn, signUp, signOut, refreshProfile }}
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
