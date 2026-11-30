import { useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase, errorMessage } from '../lib/supabase'
import { AuthContext } from './context'

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(Boolean(supabase))
  const [error, setError] = useState('')
  const [recovery, setRecovery] = useState(false)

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

  return <AuthContext.Provider value={{ session, loading, error, recovery, finishRecovery: () => setRecovery(false) }}>{children}</AuthContext.Provider>
}
