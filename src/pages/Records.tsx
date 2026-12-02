import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useCrm } from '../data/context'
import type { Mutation } from '../data/context'
import { stages } from '../data/types'
import { useAuth } from '../auth/context'
import { db, errorMessage } from '../lib/supabase'

function useSave() {
  const { mutate } = useCrm()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  async function save(operation: Mutation, after?: () => void) {
    setBusy(true); setError(''); setMessage('')
    try { await mutate(operation); setMessage('Saved.'); after?.() }
    catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }
  return { busy, save, feedback: <>{error && <p role="alert" className="my-3 text-sm text-red-700">{error}</p>}{message && <p role="status" className="my-3 text-sm text-green-700">{message}</p>}</> }
}

function Page({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return <div className="space-y-6"><div><h1 className="text-3xl font-medium">{title}</h1><p className="mt-2 text-sm text-slate-500">{subtitle}</p></div>{children}</div>
}

function CompanySelect() {
  const { companies } = useCrm()
  return <label className="field">Company<select name="company_id" required defaultValue=""><option value="" disabled>Select a company</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
}

function NoCompanies() {
  return <p className="rounded-xl border border-slate-200 p-5 text-sm">Add a company first. <Link to="/companies?new=1" className="text-green-700 underline">Go to Companies</Link></p>
}

export function Companies() {
  const { companies, workspace } = useCrm()
  const [params, setParams] = useSearchParams()
  const editing = companies.find((c) => c.id === params.get('edit'))
  const open = params.has('new') || Boolean(editing)
  const { busy, save, feedback } = useSave()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const name = String(form.get('name')).trim()
    const values = { name, initials: name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase(), contact_name: String(form.get('contact_name')).trim(), email: String(form.get('email')).trim(), notes: String(form.get('notes')).trim() }
    void save(() => editing
      ? db().from('companies').update(values).eq('id', editing.id).eq('workspace_id', workspace.id).select().single()
      : db().from('companies').insert({ ...values, workspace_id: workspace.id }), () => setParams({}))
  }
  return <Page title="Companies" subtitle="Sponsor contacts and relationship notes, saved to your workspace.">
    <button className="btn-primary" onClick={() => setParams({ new: '1' })}>Add company</button>
    {feedback}
    {open && <form key={editing?.id ?? 'new'} onSubmit={submit} className="record-form">
      <h2 className="font-semibold">{editing ? 'Edit company' : 'New company'}</h2>
      <label className="field">Company name<input name="name" defaultValue={editing?.name} required maxLength={160} /></label>
      <label className="field">Contact name<input name="contact_name" defaultValue={editing?.contact_name} maxLength={160} /></label>
      <label className="field">Contact email<input name="email" type="email" defaultValue={editing?.email} /></label>
      <label className="field">Notes<textarea name="notes" defaultValue={editing?.notes} maxLength={10000} /></label>
      <div className="flex gap-4"><button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save company'}</button><button type="button" onClick={() => setParams({})} disabled={busy}>Cancel</button></div>
    </form>}
    <div className="space-y-3">{companies.length === 0 && <p className="text-sm text-slate-500">No companies yet.</p>}{companies.map((c) => <article key={c.id} className="flex items-start justify-between rounded-xl border border-slate-200 p-5">
      <div><h2 className="font-semibold">{c.name}</h2><p className="text-sm text-slate-500">{c.contact_name} {c.email && <a href={`mailto:${c.email}`} className="text-green-700">{c.email}</a>}</p><p className="mt-2 whitespace-pre-wrap text-sm">{c.notes}</p></div>
      <button className="text-sm text-green-700" onClick={() => setParams({ edit: c.id })}>Edit</button>
    </article>)}</div>
  </Page>
}

export function FollowUps() {
  const { companies, followUps, workspace } = useCrm()
  const { busy, save, feedback } = useSave()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    void save(() => db().from('follow_ups').insert({ workspace_id: workspace.id, company_id: form.get('company_id'), task: String(form.get('task')).trim(), due_date: form.get('due_date') || null }), () => element.reset())
  }
  return <Page title="Follow-ups" subtitle="Track the next step for each relationship.">
    {feedback}
    {companies.length ? <form onSubmit={submit} className="record-form"><CompanySelect /><label className="field">Task<input name="task" required maxLength={1000} /></label><label className="field">Due date<input name="due_date" type="date" /></label><button className="btn-primary" disabled={busy}>Add follow-up</button></form> : <NoCompanies />}
    <div className="space-y-3">{followUps.length === 0 && <p className="text-sm text-slate-500">No follow-ups yet.</p>}{followUps.map((f) => <label key={f.id} className="flex items-center gap-4 rounded-xl border border-slate-200 p-5">
      <input type="checkbox" checked={f.completed} disabled={busy} onChange={() => void save(() => db().from('follow_ups').update({ completed: !f.completed }).eq('id', f.id).eq('workspace_id', workspace.id).select().single())} />
      <span className={f.completed ? 'line-through opacity-50' : ''}><span className="block font-medium">{f.task}</span><span className="text-sm text-slate-500">{companies.find((c) => c.id === f.company_id)?.name} · {f.due_date || f.due_label || 'No due date'}</span></span>
    </label>)}</div>
  </Page>
}

export function Pipeline() {
  const { companies, sponsorships, workspace } = useCrm()
  const { busy, save, feedback } = useSave()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    void save(() => db().from('sponsorships').insert({ workspace_id: workspace.id, company_id: form.get('company_id'), title: String(form.get('title')).trim(), amount: Number(form.get('amount')), stage: form.get('stage'), semester: workspace.semester }), () => element.reset())
  }
  return <Page title="Pipeline" subtitle={`Manage sponsorship requests for ${workspace.semester}.`}>
    {workspace.legacy_snapshot && <p className="text-sm text-slate-500">The dashboard also includes imported summary totals. No individual requests were included in that source; requests you add here are additional.</p>}
    {feedback}
    {companies.length ? <form onSubmit={submit} className="record-form"><CompanySelect /><label className="field">Request title<input name="title" required maxLength={160} /></label><label className="field">Amount (USD)<input name="amount" type="number" min="0" max="999999999999.99" step="0.01" required /></label><label className="field">Stage<select name="stage">{stages.map((s) => <option key={s}>{s}</option>)}</select></label><button disabled={busy} className="btn-primary">Add request</button></form> : <NoCompanies />}
    {sponsorships.length === 0 && <p className="text-sm text-slate-500">No individual requests yet.</p>}
    {sponsorships.map((s) => <article key={s.id} className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 p-5"><div><h2 className="font-semibold">{s.title}</h2><p className="text-sm text-slate-500">{companies.find((c) => c.id === s.company_id)?.name} · ${Number(s.amount).toLocaleString()} · {s.semester}</p></div><label className="field">Stage<select value={s.stage} disabled={busy} onChange={(e) => void save(() => db().from('sponsorships').update({ stage: e.target.value }).eq('id', s.id).eq('workspace_id', workspace.id).select().single())}>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select></label></article>)}
  </Page>
}

export function Partnerships() {
  const { companies, partnerships, workspace } = useCrm()
  const { busy, save, feedback } = useSave()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const element = event.currentTarget
    const form = new FormData(element)
    void save(() => db().from('partnerships').insert({ workspace_id: workspace.id, company_id: form.get('company_id'), title: String(form.get('title')).trim(), notes: String(form.get('notes')).trim() }), () => element.reset())
  }
  return <Page title="Partnerships" subtitle="Keep track of active sponsor agreements.">{feedback}
    {workspace.legacy_snapshot && <p className="text-sm text-slate-500">The original site listed {workspace.legacy_snapshot.navCounts.partnerships} partnerships without details. That count is preserved in your imported snapshot.</p>}
    {companies.length ? <form onSubmit={submit} className="record-form"><CompanySelect /><label className="field">Partnership title<input name="title" required maxLength={160} /></label><label className="field">Agreement notes<textarea name="notes" maxLength={10000} /></label><button disabled={busy} className="btn-primary">Add partnership</button></form> : <NoCompanies />}
    {partnerships.length === 0 && <p className="text-sm text-slate-500">No partnership records yet.</p>}
    {partnerships.map((p) => <article key={p.id} className="rounded-xl border border-slate-200 p-5"><h2 className="font-semibold">{p.title}</h2><p className="text-sm text-slate-500">{companies.find((c) => c.id === p.company_id)?.name}</p><p className="mt-2 whitespace-pre-wrap text-sm">{p.notes}</p></article>)}
  </Page>
}

export function Activity() {
  const { activity } = useCrm()
  return <Page title="Activity" subtitle="The latest 100 saved changes in your workspace."><div className="divide-y divide-slate-100 rounded-xl border border-slate-200">{activity.length === 0 && <p className="p-5 text-sm text-slate-500">No activity yet.</p>}{activity.map((a) => <article key={a.id} className="flex justify-between gap-4 p-5 text-sm"><span>{a.action} · {a.entity.replaceAll('_', ' ')}</span><time dateTime={a.created_at} className="text-slate-500">{new Date(a.created_at).toLocaleString()}</time></article>)}</div></Page>
}

export function Members() {
  const { members } = useCrm()
  return <Page title="Members" subtitle="People who can access this workspace.">{members.map((m) => <article key={m.user_id} className="flex justify-between rounded-xl border border-slate-200 p-5"><span>{m.profiles.full_name}</span><span className="text-sm capitalize text-slate-500">{m.role}</span></article>)}<p className="text-sm text-slate-500">New sign-ups create separate private workspaces. Shared membership is managed by your database administrator.</p></Page>
}

export function Settings() {
  const { workspace, members } = useCrm()
  const { session } = useAuth()
  const { busy, save, feedback } = useSave()
  const ownProfile = members.find((m) => m.user_id === session?.user.id)
  function organizationSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void save(() => db().from('workspaces').update({ name: String(form.get('name')).trim(), semester: String(form.get('semester')).trim(), goal: Number(form.get('goal')) }).eq('id', workspace.id).select().single())
  }
  function profileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void save(() => db().from('profiles').update({ full_name: String(form.get('name')).trim() }).eq('id', session!.user.id).select().single())
  }
  return <Page title="Settings" subtitle="Manage your profile and organization.">{feedback}
    <form onSubmit={profileSubmit} className="record-form"><h2 className="font-semibold">Your profile</h2><label className="field">Full name<input name="name" required maxLength={120} defaultValue={ownProfile?.profiles.full_name} /></label><p className="text-sm text-slate-500">{session?.user.email}</p><button disabled={busy} className="btn-primary">Save profile</button></form>
    {workspace.owner_id === session?.user.id && <form onSubmit={organizationSubmit} className="record-form"><h2 className="font-semibold">Organization</h2><label className="field">Name<input name="name" required maxLength={120} defaultValue={workspace.name} /></label><label className="field">Current semester<input name="semester" required maxLength={80} defaultValue={workspace.semester} /></label><label className="field">Fundraising goal (USD)<input name="goal" type="number" min="0" step="0.01" max="999999999999.99" required defaultValue={workspace.goal} /></label><button disabled={busy} className="btn-primary">Save organization</button></form>}
  </Page>
}
