import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { StoreContext, computeStats, deliverablesFor } from './context'
import type { DataState, DraftKind, NewCompany, StoreValue } from './context'
import {
  companyInitials, createWorkspace, emptyExtras, loadCrm, loadExtras, primaryContactId, saveExtras, toDataState, toDbStage,
} from './live'
import type { CrmRows, Extras } from './live'
import type { Contact, Member } from '../data/mock'
import { TODAY } from '../data/mock'
import { db, errorMessage } from '../lib/supabase'
import { useAuth } from '../auth/context'
import { LogoMark } from '../components/Logo'

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// Live mode: the same interface as the demo store, saved to Supabase.
export default function LiveStoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const { signOut } = useAuth()
  const [crm, setCrm] = useState<CrmRows | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'onboarding' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [extras, setExtras] = useState<Extras>(emptyExtras)
  const [syncError, setSyncError] = useState('')
  const [addCompanyOpen, setAddCompanyOpen] = useState(false)
  const [draft, setDraft] = useState<{ companyId: string | null; kind: DraftKind } | null>(null)
  const [creating, setCreating] = useState(false)

  const apply = useCallback((next: CrmRows | null) => {
    if (!next) { setCrm(null); setStatus('onboarding'); return }
    setCrm(next)
    setExtras(loadExtras(next.workspace.id))
    setStatus('ready')
  }, [])

  useEffect(() => {
    let active = true
    loadCrm()
      .then((next) => { if (active) apply(next) })
      .catch((reason: unknown) => { if (active) { setLoadError(errorMessage(reason)); setStatus('error') } })
    return () => { active = false }
  }, [apply])

  const refresh = useCallback(async () => {
    const next = await loadCrm()
    if (next) setCrm(next)
  }, [])

  const data: DataState | null = useMemo(
    () => (crm ? { ...toDataState(crm, extras), currentUserId: userId } : null),
    [crm, extras, userId],
  )
  const stats = useMemo(() => (data ? computeStats(data) : null), [data])

  if (status === 'loading') {
    return <p role="status" className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading your workspace…</p>
  }

  if (status === 'error') {
    return (
      <main className="mx-auto max-w-lg space-y-4 p-10">
        <h1 className="text-2xl font-semibold">Unable to load your workspace</h1>
        <p role="alert" className="text-sm text-red-700">{loadError}</p>
        <p className="text-sm text-slate-500">If this is a new Supabase project, apply the database migration in supabase/migrations first.</p>
        <div className="flex gap-4">
          <button className="rounded-lg bg-[var(--color-sidebar)] px-4 py-2 text-sm text-white" onClick={() => { setStatus('loading'); void loadCrm().then(apply).catch((r: unknown) => { setLoadError(errorMessage(r)); setStatus('error') }) }}>Retry</button>
          <button className="text-sm underline" onClick={() => void signOut()}>Sign out</button>
        </div>
      </main>
    )
  }

  if (status === 'onboarding' || !crm || !data || !stats) {
    const create = async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault()
      const form = new FormData(event.currentTarget)
      setCreating(true); setLoadError('')
      try {
        await createWorkspace(String(form.get('name') || ''), form.has('import'))
        apply(await loadCrm())
      } catch (reason) {
        setLoadError(errorMessage(reason))
      } finally {
        setCreating(false)
      }
    }
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <LogoMark className="mb-6 text-green-600" size={28} />
          <h1 className="text-2xl font-semibold">Set up your workspace</h1>
          <p className="mt-1 text-sm text-slate-500">A private home for your organization's sponsorships.</p>
          <form onSubmit={(e) => void create(e)} className="mt-6 space-y-4">
            <label className="block">
              <span className="mb-1 block text-sm font-medium text-slate-700">Organization name</span>
              <input name="name" defaultValue="Kappa Theta Pi" required maxLength={120}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-green-600 focus:bg-white" />
            </label>
            <label className="flex items-start gap-3 text-sm text-slate-700">
              <input className="mt-1 accent-green-700" name="import" type="checkbox" defaultChecked />
              <span>Import the existing sample data: companies, follow-ups, past sponsors and historical totals.</span>
            </label>
            {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
            <button className="w-full rounded-xl bg-[var(--color-sidebar)] px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50" disabled={creating}>
              {creating ? 'Creating…' : 'Create workspace'}
            </button>
          </form>
          <button className="mt-4 text-xs text-slate-500 underline" onClick={() => void signOut()}>Sign out</button>
        </div>
      </main>
    )
  }

  const ws = crm.workspace
  const company = (id: string) => crm.companies.find((c) => c.id === id)

  // Saves extras for this workspace (fields the database doesn't store yet).
  const updateExtras = (change: (e: Extras) => Extras) =>
    setExtras((prev) => { const next = change(prev); saveExtras(ws.id, next); return next })

  // Runs a database write, then reloads so every page shows the saved data.
  const run = (operation: () => Promise<void>) => {
    void operation()
      .then(refresh)
      .catch((reason: unknown) => setSyncError(errorMessage(reason)))
  }
  const check = ({ error }: { error: { message: string } | null }) => { if (error) throw error }

  const currentUser: Member = data.members.find((m) => m.id === userId)
    ?? { id: userId, name: 'You', email: '', title: 'Member', role: 'Editor' }

  const writePrimary = async (companyId: string, contact: { name: string; email: string; title: string; phone: string } | null) => {
    check(await db().from('companies').update({ contact_name: contact?.name ?? '', email: contact?.email ?? '' }).eq('id', companyId))
    updateExtras((e) => ({ ...e, primaryContact: { ...e.primaryContact, [companyId]: { title: contact?.title ?? '', phone: contact?.phone ?? '' } } }))
  }

  // The current database primary contact, as a contact kept in extras.
  const demotedPrimary = (companyId: string): Contact | null => {
    const c = company(companyId)
    if (!c?.contact_name.trim()) return null
    return {
      id: newId('p'), companyId, name: c.contact_name, email: c.email,
      title: extras.primaryContact[companyId]?.title ?? '', phone: extras.primaryContact[companyId]?.phone ?? '',
      isPrimary: false, isActive: true,
    }
  }

  const value: StoreValue = {
    data,
    stats,
    currentUser,
    semester: stats.semester,
    live: true,
    workspaceId: crm.workspace.id,
    syncError,
    clearSyncError: () => setSyncError(''),
    addCompanyOpen,
    setAddCompanyOpen,
    draft,
    openDraft: (companyId, kind = 'first_ask') => setDraft({ companyId, kind }),
    closeDraft: () => setDraft(null),

    addCompany: async (c: NewCompany) => {
      const { data: row, error } = await db().from('companies').insert({
        workspace_id: ws.id, name: c.name.trim(), initials: companyInitials(c.name),
        contact_name: c.contactName.trim(), email: c.contactEmail.trim(),
      }).select('id').single()
      if (error) throw error
      const id = (row as { id: string }).id
      updateExtras((e) => ({
        ...e,
        companies: { ...e.companies, [id]: { industry: c.industry.trim(), website: c.website.trim(), location: c.location.trim(), tier: c.tier } },
        primaryContact: { ...e.primaryContact, [id]: { title: c.contactTitle.trim(), phone: '' } },
      }))
      if (c.askAmount > 0) {
        const { data: req, error: reqError } = await db().from('sponsorships').insert({
          workspace_id: ws.id, company_id: id, title: c.purpose.trim() || 'General sponsorship',
          stage: 'Prospect', amount: c.askAmount, semester: ws.semester,
        }).select('id').single()
        if (reqError) throw reqError
        const reqId = (req as { id: string }).id
        updateExtras((e) => ({ ...e, requests: { ...e.requests, [reqId]: { tier: c.tier, ownerId: userId } } }))
      }
      await refresh()
      return id
    },

    updateCompany: (id, patch) => {
      const { name, notes, ...rest } = patch
      if (Object.keys(rest).length) {
        updateExtras((e) => ({ ...e, companies: { ...e.companies, [id]: { ...e.companies[id], ...rest } } }))
      }
      if (name !== undefined || notes !== undefined) {
        run(async () => check(await db().from('companies').update({
          ...(name !== undefined ? { name: name.trim(), initials: companyInitials(name) } : {}),
          ...(notes !== undefined ? { notes } : {}),
        }).eq('id', id)))
      }
    },

    setArchived: (id, archived) =>
      updateExtras((e) => ({ ...e, companies: { ...e.companies, [id]: { ...e.companies[id], archivedAt: archived ? TODAY : null } } })),

    addContact: (contact) => {
      const hasPrimary = Boolean(company(contact.companyId)?.contact_name.trim())
      if (contact.isPrimary || !hasPrimary) {
        const old = demotedPrimary(contact.companyId)
        if (old) updateExtras((e) => ({ ...e, contacts: [...e.contacts, old] }))
        run(() => writePrimary(contact.companyId, contact))
      } else {
        updateExtras((e) => ({ ...e, contacts: [...e.contacts, { ...contact, id: newId('p'), isPrimary: false }] }))
      }
    },

    setPrimaryContact: (contactId) => {
      const target = extras.contacts.find((c) => c.id === contactId)
      if (!target) return
      const old = demotedPrimary(target.companyId)
      updateExtras((e) => ({ ...e, contacts: [...e.contacts.filter((c) => c.id !== contactId), ...(old ? [old] : [])] }))
      run(() => writePrimary(target.companyId, target))
    },

    toggleContactActive: (contactId) => {
      const primary = data.contacts.find((c) => c.id === contactId && c.isPrimary)
      if (primary) {
        const old = demotedPrimary(primary.companyId)
        if (old) updateExtras((e) => ({ ...e, contacts: [...e.contacts, { ...old, isActive: false }] }))
        run(() => writePrimary(primary.companyId, null))
        return
      }
      updateExtras((e) => ({ ...e, contacts: e.contacts.map((c) => (c.id === contactId ? { ...c, isActive: !c.isActive } : c)) }))
    },

    updateContact: (id, patch) => {
      const target = data.contacts.find((c) => c.id === id)
      if (!target) return
      const merged = { ...target, ...patch }
      if (target.id === primaryContactId(target.companyId)) {
        if (patch.isActive === false) { value.toggleContactActive(id); return }
        run(() => writePrimary(target.companyId, merged))
        return
      }
      updateExtras((e) => ({ ...e, contacts: e.contacts.map((c) => (c.id === id ? { ...merged, isPrimary: false } : c)) }))
      if (patch.isPrimary && merged.isActive) value.setPrimaryContact(id)
    },

    addRequest: (r) =>
      run(async () => {
        const { data: row, error } = await db().from('sponsorships').insert({
          workspace_id: ws.id, company_id: r.companyId, title: r.purpose.trim() || 'General sponsorship',
          stage: toDbStage[r.stage], amount: r.amount, semester: ws.semester,
        }).select('id').single()
        if (error) throw error
        const reqId = (row as { id: string }).id
        updateExtras((e) => ({ ...e, requests: { ...e.requests, [reqId]: { tier: r.tier, ownerId: userId } } }))
      }),

    moveRequest: (id, stage) => {
      const current = data.requests.find((r) => r.id === id)
      if (!current || current.stage === stage) return
      // Show the move right away, then save it.
      setCrm((prev) => prev && { ...prev, sponsorships: prev.sponsorships.map((s) => (s.id === id ? { ...s, stage: toDbStage[stage] } : s)) })
      run(async () => check(await db().from('sponsorships').update({ stage: toDbStage[stage] }).eq('id', id)))
    },

    updateRequest: (id, patch) => {
      const { tier, ownerId, amount, purpose, stage } = patch
      if (tier !== undefined || ownerId !== undefined) {
        updateExtras((e) => ({
          ...e,
          requests: { ...e.requests, [id]: { ...e.requests[id], ...(tier !== undefined ? { tier } : {}), ...(ownerId !== undefined ? { ownerId } : {}) } },
        }))
      }
      if (amount !== undefined || purpose !== undefined || stage !== undefined) {
        run(async () => check(await db().from('sponsorships').update({
          ...(amount !== undefined ? { amount } : {}),
          ...(purpose !== undefined ? { title: purpose.trim() || 'General sponsorship' } : {}),
          ...(stage !== undefined ? { stage: toDbStage[stage] } : {}),
        }).eq('id', id)))
      }
    },

    addFollowUp: (f) =>
      run(async () => {
        const { data: row, error } = await db().from('follow_ups').insert({
          workspace_id: ws.id, company_id: f.companyId, task: f.task.trim(), due_date: f.dueOn,
        }).select('id').single()
        if (error) throw error
        const fid = (row as { id: string }).id
        updateExtras((e) => ({ ...e, followUps: { ...e.followUps, [fid]: { assigneeId: f.assigneeId } } }))
      }),

    updateFollowUp: (id, patch) => {
      if (patch.assigneeId !== undefined) {
        updateExtras((e) => ({ ...e, followUps: { ...e.followUps, [id]: { ...e.followUps[id], assigneeId: patch.assigneeId } } }))
      }
      run(async () => check(await db().from('follow_ups').update({
        ...(patch.task !== undefined ? { task: patch.task.trim() } : {}),
        ...(patch.dueOn !== undefined ? { due_date: patch.dueOn, due_label: '' } : {}),
        ...(patch.companyId !== undefined ? { company_id: patch.companyId } : {}),
      }).eq('id', id)))
    },

    deleteFollowUp: (id) => run(async () => check(await db().from('follow_ups').delete().eq('id', id))),

    toggleFollowUp: (id) => {
      const f = data.followUps.find((x) => x.id === id)
      if (!f) return
      const done = !f.done
      updateExtras((e) => ({ ...e, followUps: { ...e.followUps, [id]: { ...e.followUps[id], completedOn: done ? TODAY : null } } }))
      setCrm((prev) => prev && { ...prev, followUps: prev.followUps.map((x) => (x.id === id ? { ...x, completed: done } : x)) })
      run(async () => check(await db().from('follow_ups').update({ completed: done }).eq('id', id)))
    },

    toggleDeliverable: (requestId, deliverableId) =>
      updateExtras((e) => ({
        ...e,
        deliverables: {
          ...e.deliverables,
          [requestId]: deliverablesFor(data, requestId).map((x) => (x.id === deliverableId ? { ...x, done: !x.done } : x)),
        },
      })),

    inviteMember: () => setSyncError('Inviting members isn’t available yet. An admin adds members in Supabase for now.'),
    setMemberRole: () => setSyncError('Changing roles isn’t available yet. An admin manages roles in Supabase for now.'),

    setGoal: (goal) => run(async () => check(await db().from('workspaces').update({ goal }).eq('id', ws.id))),
    setOrgName: (name) => run(async () => check(await db().from('workspaces').update({ name: name.trim() }).eq('id', ws.id))),
    setSemesterName: (name) => run(async () => check(await db().from('workspaces').update({ semester: name.trim() }).eq('id', ws.id))),
    setSemesterDates: (startsOn, endsOn) =>
      updateExtras((e) => ({ ...e, semesterDates: { ...e.semesterDates, [ws.semester]: { startsOn, endsOn } } })),

    // The database records changes itself; email drafts aren't logged in live mode.
    logActivity: () => {},
    resetDemo: () => {},
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
