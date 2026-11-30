import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Leaf } from 'lucide-react'
import { useAuth } from '../auth/context'
import { db, errorMessage } from '../lib/supabase'

export default function Auth({ mode }: { mode: 'login' | 'signup' | 'forgot' | 'reset' }) {
  const { session, loading, recovery, finishRecovery } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const title = { login: 'Welcome back', signup: 'Create your account', forgot: 'Reset your password', reset: 'Choose a new password' }[mode]
  const destination = typeof location.state?.from === 'string' && location.state.from.startsWith('/') && !location.state.from.startsWith('//') ? location.state.from : '/'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error } = await db().auth.signUp({ email, password, options: {
          data: { full_name: String(form.get('name')).trim() }, emailRedirectTo: `${window.location.origin}/`,
        } })
        if (error) throw error
        if (data.session) navigate('/')
        else setMessage('Check your email to confirm your account, then sign in. If you already have an account, use Sign in or reset your password.')
      } else if (mode === 'login') {
        const { error } = await db().auth.signInWithPassword({ email, password })
        if (error) throw error
        navigate(destination, { replace: true })
      } else if (mode === 'forgot') {
        const { error } = await db().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
        if (error) throw error
        setMessage('If an account exists for that email, you will receive a password reset link.')
      } else {
        if (password !== form.get('confirm')) throw new Error('The passwords do not match.')
        const { error } = await db().auth.updateUser({ password })
        if (error) throw error
        finishRecovery()
        navigate('/', { replace: true })
      }
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }

  if (loading) return <p className="p-10">Checking your session…</p>
  if (session && !recovery && (mode === 'login' || mode === 'signup')) return <Navigate to={destination} replace />
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <Link to="/login" className="mb-8 flex items-center gap-2 text-xl font-semibold text-green-800"><Leaf /> Evergreen</Link>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mb-6 mt-2 text-sm text-slate-500">Your sponsorships, relationships, and team in one place.</p>
        {mode === 'reset' && !session ? <p role="alert">This reset link is expired or invalid. <Link className="text-green-700 underline" to="/forgot-password">Request a new link</Link>.</p> : (
          <form onSubmit={submit} className="space-y-4">
            {mode === 'signup' && <label className="field">Full name<input name="name" autoComplete="name" required maxLength={120} /></label>}
            {mode !== 'reset' && <label className="field">Email<input name="email" type="email" autoComplete="email" required /></label>}
            {mode !== 'forgot' && <label className="field">Password<input name="password" type="password" minLength={mode === 'login' ? 1 : 8} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>}
            {mode === 'reset' && <label className="field">Confirm password<input name="confirm" type="password" autoComplete="new-password" required minLength={8} /></label>}
            {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
            {message && <p role="status" className="text-sm text-green-700">{message}</p>}
            <button disabled={busy} className="btn-primary w-full">{busy ? 'Please wait…' : { login: 'Sign in', signup: 'Create account', forgot: 'Send reset link', reset: 'Save password' }[mode]}</button>
          </form>
        )}
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm text-green-700">
          <Link to={mode === 'login' ? '/signup' : '/login'}>{mode === 'login' ? 'Create an account' : 'Back to sign in'}</Link>
          {mode === 'login' && <Link to="/forgot-password">Forgot password?</Link>}
        </div>
      </div>
    </main>
  )
}
