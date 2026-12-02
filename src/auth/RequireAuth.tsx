import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './context'

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { mode, loading, error, recovery } = useAuth()
  const location = useLocation()

  if (loading) return <p role="status" className="flex min-h-screen items-center justify-center text-sm text-slate-500">Checking your session…</p>
  if (error && !mode) {
    return (
      <main className="mx-auto max-w-md p-10">
        <p role="alert" className="text-sm text-red-700">{error}</p>
        <a className="mt-3 inline-block text-sm text-green-700 underline" href="/login">Return to sign in</a>
      </main>
    )
  }
  if (!mode) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  if (recovery) return <Navigate to="/reset-password" replace />
  return <>{children}</>
}
