import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Info } from 'lucide-react'
import { LogoMark } from '../components/Logo'
import { useAuth } from '../auth/context'
import { db, errorMessage, isSupabaseConfigured } from '../lib/supabase'

type Mode = 'login' | 'signup' | 'forgot' | 'reset'

const titles: Record<Mode, string> = {
  login: 'Sign in',
  signup: 'Create your account',
  forgot: 'Reset your password',
  reset: 'Choose a new password',
}

const inputClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none transition focus:border-green-600 focus:bg-white disabled:opacity-60'

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  )
}

// Sign-in flows from Rishith's Auth page (main), in Evergreen's design, plus demo mode.
export default function LoginPage({ mode = 'login' }: { mode?: Mode }) {
  const { session, mode: authMode, loading, recovery, finishRecovery, startDemo } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  const from = (location.state as { from?: string } | null)?.from
  const destination = typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : '/'

  if (loading) return <p className="flex min-h-screen items-center justify-center text-sm text-slate-500">Checking your session…</p>
  if (authMode && !recovery && (mode === 'login' || mode === 'signup')) return <Navigate to={destination} replace />

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const email = String(form.get('email') || '').trim()
    const password = String(form.get('password') || '')
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await db().auth.signUp({
          email, password,
          options: { data: { full_name: String(form.get('name') || '').trim() }, emailRedirectTo: `${window.location.origin}/` },
        })
        if (signUpError) throw signUpError
        if (data.session) navigate('/')
        else setMessage('Check your email to confirm your account, then sign in. If you already have an account, sign in or reset your password.')
      } else if (mode === 'login') {
        const { error: signInError } = await db().auth.signInWithPassword({ email, password })
        if (signInError) throw signInError
        navigate(destination, { replace: true })
      } else if (mode === 'forgot') {
        const { error: resetError } = await db().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
        if (resetError) throw resetError
        setMessage('If an account exists for that email, you will receive a password reset link.')
      } else {
        if (password !== form.get('confirm')) throw new Error('The passwords do not match.')
        const { error: updateError } = await db().auth.updateUser({ password })
        if (updateError) throw updateError
        finishRecovery()
        navigate('/', { replace: true })
      }
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusy(false)
    }
  }

  function exploreDemo() {
    startDemo()
    navigate(destination, { replace: true })
  }

  const disabled = !isSupabaseConfigured

  return (
    <div className="flex min-h-screen bg-white">
      <aside className="hidden w-[44%] flex-col justify-between bg-[var(--color-sidebar)] p-12 text-white lg:flex">
        <div className="flex items-center gap-2">
          <LogoMark className="text-green-500" size={28} />
          <span className="text-xl font-semibold">Evergreen</span>
        </div>
        <div>
          <p className="text-4xl font-medium leading-tight tracking-tight">Sponsor history that survives leadership changes.</p>
          <p className="mt-4 max-w-md text-sm text-slate-400">
            One shared record of every company, contact, ask and follow-up, owned by your organization, not by whoever held the role last year.
          </p>
        </div>
        <p className="text-xs text-slate-500">Kappa Theta Pi · UT Dallas</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden"><LogoMark className="text-green-600" size={28} /></div>
          <h1 className="text-2xl font-semibold text-slate-900">{titles[mode]}</h1>
          <p className="mt-1 text-sm text-slate-500">Your sponsorships, relationships and team in one place.</p>

          {disabled && (
            <div className="mt-6 flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <Info size={16} className="mt-0.5 shrink-0" />
              <p>Account sign-in isn't connected on this computer yet. Add the team's Supabase URL and publishable key to a <code>.env.local</code> file, or explore with demo data below.</p>
            </div>
          )}

          {mode === 'reset' && !session ? (
            <p role="alert" className="mt-6 text-sm text-slate-700">
              This reset link is expired or invalid. <Link className="text-green-700 underline" to="/forgot-password">Request a new link</Link>.
            </p>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              {mode === 'signup' && (
                <Field label="Full name"><input name="name" autoComplete="name" required maxLength={120} disabled={disabled} className={inputClass} /></Field>
              )}
              {mode !== 'reset' && (
                <Field label="Email"><input name="email" type="email" autoComplete="email" required disabled={disabled} className={inputClass} placeholder="member@organization.edu" /></Field>
              )}
              {mode !== 'forgot' && (
                <Field label={mode === 'reset' ? 'New password' : 'Password'}>
                  <input name="password" type="password" required disabled={disabled} className={inputClass}
                    minLength={mode === 'login' ? 1 : 8} maxLength={128}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder={mode === 'login' ? '••••••••' : 'At least 8 characters'} />
                </Field>
              )}
              {mode === 'reset' && (
                <Field label="Confirm password"><input name="confirm" type="password" autoComplete="new-password" required minLength={8} disabled={disabled} className={inputClass} /></Field>
              )}
              {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
              {message && <div role="status" className="rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-800">{message}</div>}
              <button type="submit" disabled={busy || disabled}
                className="w-full rounded-xl bg-[var(--color-sidebar)] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50">
                {busy ? 'Please wait…' : { login: 'Sign in', signup: 'Create account', forgot: 'Send reset link', reset: 'Save password' }[mode]}
              </button>
            </form>
          )}

          <div className="mt-5 flex flex-wrap justify-between gap-3 text-sm text-green-700">
            <Link to={mode === 'login' ? '/signup' : '/login'} className="hover:underline">{mode === 'login' ? 'Create an account' : 'Back to sign in'}</Link>
            {mode === 'login' && <Link to="/forgot-password" className="hover:underline">Forgot password?</Link>}
          </div>

          {mode === 'login' && (
            <>
              <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
                <span className="h-px flex-1 bg-slate-200" /> or <span className="h-px flex-1 bg-slate-200" />
              </div>
              <button onClick={exploreDemo}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50">
                Explore with demo data <ArrowRight size={15} />
              </button>
              <p className="mt-2 text-center text-[11px] text-slate-500">Sample data for Kappa Theta Pi, saved only in this browser.</p>
            </>
          )}
        </div>
      </main>
    </div>
  )
}
