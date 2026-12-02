import { useCallback, useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { db, errorMessage } from '../lib/supabase'
import { CrmContext } from './context'
import type { Mutation } from './context'
import type { CrmData } from './types'
import { loadCrm } from './api'

export default function CrmProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<CrmData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const refresh = useCallback(async () => {
    try { setData(await loadCrm()); setError('') }
    catch (reason) { setError(errorMessage(reason)) }
    finally { setLoading(false) }
  }, [])

  useEffect(() => {
    let active = true
    void loadCrm().then((next) => { if (active) { setData(next); setLoading(false) } }).catch((reason: unknown) => {
      if (active) { setError(errorMessage(reason)); setLoading(false) }
    })
    return () => { active = false }
  }, [])

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    setBusy(true); setError('')
    try {
      const { error } = await db().rpc('create_workspace', { p_name: String(form.get('name')).trim(), p_import_existing: form.has('import') })
      if (error) throw error
      await refresh()
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }

  async function mutate(operation: Mutation) {
    const { error } = await operation()
    if (error) throw error
    await refresh()
  }

  if (loading) return <p role="status" className="p-10">Loading your workspace…</p>
  if (error) return <main className="mx-auto max-w-xl space-y-4 p-10"><h1 className="text-2xl font-semibold">Unable to load your workspace</h1><p role="alert">{error}</p><p className="text-sm text-slate-500">If this is a new project, apply the database migration described in README.md.</p><button className="btn-primary" onClick={() => void refresh()}>Retry</button><button className="ml-4 underline" onClick={() => void db().auth.signOut().then(({ error }) => { if (error) setError(error.message) })}>Sign out</button></main>
  if (!data) return (
    <main className="mx-auto max-w-lg space-y-5 p-10">
      <h1 className="text-2xl font-semibold">Set up your workspace</h1>
      <p className="text-sm text-slate-500">Create a private home for your organization's sponsorships.</p>
      <form onSubmit={create} className="space-y-4">
        <label className="field">Organization name<input name="name" defaultValue="Kappa Theta Pi" required maxLength={120} /></label>
        <label className="flex items-start gap-3 text-sm"><input className="mt-1" name="import" type="checkbox" defaultChecked /><span>Import the existing website data, including companies, follow-ups, renewals, and historical dashboard totals.</span></label>
        <button className="btn-primary" disabled={busy}>{busy ? 'Creating…' : 'Create workspace'}</button>
      </form>
    </main>
  )
  return <CrmContext.Provider value={{ ...data, refresh, mutate }}>{children}</CrmContext.Provider>
}
