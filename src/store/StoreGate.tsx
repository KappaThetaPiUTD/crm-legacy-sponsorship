import type { ReactNode } from 'react'
import { useAuth } from '../auth/context'
import StoreProvider from './StoreProvider'
import LiveStoreProvider from './LiveStoreProvider'

// Real accounts use Supabase; demo mode uses sample data in this browser.
export default function StoreGate({ children }: { children: ReactNode }) {
  const { mode, session } = useAuth()
  if (mode === 'live' && session) {
    return <LiveStoreProvider key={session.user.id} userId={session.user.id}>{children}</LiveStoreProvider>
  }
  return <StoreProvider>{children}</StoreProvider>
}
