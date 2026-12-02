import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, errorMessage } from '../lib/supabase'
import { AUTH_EVENT, endDemoSession, isDemoSession, startDemoSession } from '../lib/session'
import { AuthContext } from './context'

// Based on Rishith's AuthProvider (main), plus demo sessions.
export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [demo, setDemo] = useState(isDemoSession)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState('')
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    const onDemoChange = () => setDemo(isDemoSession())
    window.addEventListener(AUTH_EVENT, onDemoChange)
    return () => window.removeEventListener(AUTH_EVENT, onDemoChange)
  }, [])

  useEffect(() => {
    if (!supabase) return
    let active = true
    let authEventReceived = false
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      authEventReceived = true
      if (!active) return
      setSession(nextSession)
      setLoading(false)
      setError('')
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (event === 'SIGNED_OUT') setRecovery(false)
    })
    void supabase.auth.getSession().then(({ data, error: authError }) => {
      if (!active || authEventReceived) return
      setSession(data.session)
      setError(authError ? authError.message : '')
      setLoading(false)
    }).catch((reason: unknown) => {
      if (active) { setError(errorMessage(reason)); setLoading(false) }
    })
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  // A real session always wins over demo mode.
  const mode = session ? 'live' : demo ? 'demo' : null

  const signOut = async () => {
    if (mode === 'demo') { endDemoSession(); return }
    if (supabase) await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{
      session, mode, loading: loading && !demo, error, recovery,
      finishRecovery: () => setRecovery(false), startDemo: startDemoSession, signOut,
    }}>
      {children}
    </AuthContext.Provider>
  )
}
