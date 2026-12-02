import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

// 'live': signed in with a real Supabase account. 'demo': sample data in this browser.
export type AuthMode = 'live' | 'demo' | null

export type AuthState = {
  session: Session | null
  mode: AuthMode
  loading: boolean
  error: string
  recovery: boolean
  finishRecovery: () => void
  startDemo: () => void
  signOut: () => Promise<void>
}

export const AuthContext = createContext<AuthState>({
  session: null, mode: null, loading: true, error: '', recovery: false,
  finishRecovery: () => {}, startDemo: () => {}, signOut: async () => {},
})

export const useAuth = () => useContext(AuthContext)
