import React, { createContext, useContext, useEffect, useState, useRef } from 'react'
import { supabase } from '../lib/supabase'
import { profilesApi } from '../services/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const initialised = useRef(false)
  const profileRequestId = useRef(0)

  const fetchProfile = async (userId) => {
    const requestId = ++profileRequestId.current
    if (!userId) {
      setProfile(null)
      return
    }
    try {
      const data = await profilesApi.get(userId)
      if (data) {
        if (requestId === profileRequestId.current) setProfile(data)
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
          if (requestId === profileRequestId.current) setProfile(directData)
          return
        }
      } catch (_) {}
    }
    if (requestId === profileRequestId.current) setProfile(null)
  }

  const refreshProfile = async () => {
    if (user?.id) await fetchProfile(user.id)
  }

  useEffect(() => {
    let isMounted = true
    let authSubscription = null

    if (supabase?.auth) {
      try {
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!isMounted) return
          initialised.current = true

          if (session?.user) {
            setUser(session.user)
            setProfile(null)
            fetchProfile(session.user.id).finally(() => {
              if (isMounted) setLoading(false)
            })
          } else {
            profileRequestId.current += 1
            setUser(null)
            setProfile(null)
            if (isMounted) setLoading(false)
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
          setProfile(null)
          await fetchProfile(session.user.id)
        }
        if (isMounted) setLoading(false)
      }).catch(() => {
        if (isMounted) {
          setLoading(false)
        }
      })
    } else {
      setLoading(false)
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
      profileRequestId.current += 1
    }
    window.addEventListener('xprop:unauthorized', handleUnauthorized)
    return () => window.removeEventListener('xprop:unauthorized', handleUnauthorized)
  }, [])

  const signIn = async (email, password) => {
    try {
      if (!supabase?.auth) return { error: 'Supabase authentication is not configured.' }
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) return { error: error.message }
      if (!data?.user) return { error: 'Supabase did not return an authenticated user.' }
      setUser(data.user)
      setProfile(null)
      await fetchProfile(data.user.id)
      return { error: null, user: data.user }
    } catch (err) {
      return { error: err?.message || 'Supabase authentication failed.' }
    }
  }

  const signUp = async (
    email,
    password,
    name,
    phone,
    role
  ) => {
    try {
      if (!supabase?.auth) return { error: 'Supabase authentication is not configured.' }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { name, phone, role } },
      })
      if (error) return { error: error.message }
      if (data?.session?.user) {
        setUser(data.session.user)
        setProfile(null)
        await fetchProfile(data.session.user.id)
      }
      return { error: null, user: data?.user }
    } catch (err) {
      return { error: err?.message || 'Supabase registration failed.' }
    }
  }

  const signOut = async () => {
    if (supabase?.auth) {
      try {
        await supabase.auth.signOut()
      } catch (_) {}
    }
    setUser(null)
    setProfile(null)
    profileRequestId.current += 1
  }

  const updateCurrentUserEmail = (newEmail) => {
    if (user) {
      const updatedUser = { ...user, email: newEmail }
      setUser(updatedUser)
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

