import { createContext, useContext } from 'react'
import type { Session } from '@supabase/supabase-js'

export const AuthContext = createContext<{
  session: Session | null
  loading: boolean
  error: string
  recovery: boolean
  finishRecovery: () => void
}>({ session: null, loading: true, error: '', recovery: false, finishRecovery: () => {} })

export const useAuth = () => useContext(AuthContext)
