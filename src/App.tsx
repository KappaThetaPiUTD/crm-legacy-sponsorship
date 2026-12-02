import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Auth from './pages/Auth'
import AuthProvider from './auth/AuthProvider'
import { useAuth } from './auth/context'
import { supabase } from './lib/supabase'
import CrmProvider from './data/CrmProvider'
import { Activity, Companies, FollowUps, Members, Partnerships, Pipeline, Settings } from './pages/Records'

function Protected() {
  const { session, loading, error, recovery } = useAuth()
  const location = useLocation()
  if (loading) return <p role="status" className="p-10">Checking your session…</p>
  if (error) return <main className="p-10"><p role="alert">{error}</p><a className="text-green-700 underline" href="/login">Return to sign in</a></main>
  if (!session) return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  if (recovery) return <Navigate to="/reset-password" replace />
  return <CrmProvider key={session.user.id}><Outlet /></CrmProvider>
}

export default function App() {
  if (!supabase) return <main className="mx-auto max-w-xl space-y-5 p-12"><h1 className="text-3xl font-semibold">Connect Evergreen to Supabase</h1><p>The login and database need your Supabase project configuration before you can continue.</p><p className="text-sm text-slate-600">Copy .env.example to .env.local, add your project URL and publishable key, apply the migration in supabase/migrations, then restart the development server. Full setup instructions are in README.md.</p></main>
  return <AuthProvider><Routes>
    <Route path="login" element={<Auth key="login" mode="login" />} />
    <Route path="signup" element={<Auth key="signup" mode="signup" />} />
    <Route path="forgot-password" element={<Auth key="forgot" mode="forgot" />} />
    <Route path="reset-password" element={<Auth key="reset" mode="reset" />} />
    <Route element={<Protected />}><Route element={<Layout />}>
      <Route index element={<Dashboard />} />
      <Route path="companies" element={<Companies />} />
      <Route path="pipeline" element={<Pipeline />} />
      <Route path="partnerships" element={<Partnerships />} />
      <Route path="follow-ups" element={<FollowUps />} />
      <Route path="activity" element={<Activity />} />
      <Route path="members" element={<Members />} />
      <Route path="settings" element={<Settings />} />
    </Route></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></AuthProvider>
}
