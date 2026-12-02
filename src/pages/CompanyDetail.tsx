import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Archive, ArchiveRestore, Clock, Globe, Mail, MapPin, Pencil, Plus, Star } from 'lucide-react'
import { EditCompanyModal, EditContactModal, EditFollowUpModal, EditRequestModal } from '../components/EditModals'
import { useStore } from '../store/context'
import { Avatar, Card, EmptyState, Field, Modal, StageBadge, TierBadge } from '../components/ui'
import { TODAY } from '../data/mock'
import type { Stage, Tier } from '../data/mock'
import {
  addDays, btnPrimary, btnSecondary, dueInfo, dueStyle, fmtDateTime, inputBase, inputClass, linkClass, stages, tiers, usd,
} from '../lib/format'

export default function CompanyDetail() {
  const { id = '' } = useParams()
  const store = useStore()
  const { data, currentUser } = store
  const company = data.companies.find((c) => c.id === id)

  const [contactOpen, setContactOpen] = useState(false)
  const [requestOpen, setRequestOpen] = useState(false)
  const [task, setTask] = useState('')
  const [dueOn, setDueOn] = useState(addDays(TODAY, 3))
  const [notesDraft, setNotesDraft] = useState<string | null>(null)
  const [editCompany, setEditCompany] = useState(false)
  const [editRequest, setEditRequest] = useState(false)
  const [editFollowUpId, setEditFollowUpId] = useState<string | null>(null)
  const [editContactId, setEditContactId] = useState<string | null>(null)

  if (!company) {
    return (
      <div>
        <Link to="/companies" className={linkClass}><ArrowLeft size={12} /> Back to companies</Link>
        <EmptyState title="Company not found" body="It may have been removed from this demo's data." />
      </div>
    )
  }

  const contacts = data.contacts.filter((c) => c.companyId === id).sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary) || Number(b.isActive) - Number(a.isActive))
  const request = data.requests.find((r) => r.companyId === id && r.semesterId === data.currentSemesterId)
  const gifts = data.pastGifts.filter((g) => g.companyId === id)
  const history = [...gifts, ...(request?.stage === 'received' ? [{ companyId: id, semesterName: store.semester.name, amount: request.amount }] : [])]
  const totalGiven = history.reduce((s, g) => s + g.amount, 0)
  const tasks = data.followUps.filter((f) => f.companyId === id).sort((a, b) => Number(a.done) - Number(b.done) || a.dueOn.localeCompare(b.dueOn))
  const activity = data.activity.filter((a) => a.companyId === id).slice(0, 8)
  const memberName = (mid: string | null) => data.members.find((m) => m.id === mid)?.name ?? 'Unassigned'
  const archived = !!company.archivedAt

  const addTask = (e: FormEvent) => {
    e.preventDefault()
    if (!task.trim()) return
    store.addFollowUp({ companyId: id, task, dueOn, assigneeId: currentUser.id })
    setTask('')
  }

  return (
    <div className="space-y-5">
      <Link to="/companies" className={linkClass}><ArrowLeft size={12} /> All companies</Link>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={company.name} size="lg" dark />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-medium tracking-tight">{company.name}</h1>
              <TierBadge tier={company.tier} />
              {archived && <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">Archived</span>}
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
              {company.industry && <span>{company.industry}</span>}
              {company.location && <span className="flex items-center gap-1"><MapPin size={12} />{company.location}</span>}
              {company.website && (
                <a href={`https://${company.website.replace(/^https?:\/\//, '')}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-green-700">
                  <Globe size={12} />{company.website}
                </a>
              )}
            </p>
          </div>
        </div>
        <div className="flex gap-3">
          <button className={btnSecondary} disabled={archived} onClick={() => setEditCompany(true)}><Pencil size={14} /> Edit details</button>
          <button className={btnSecondary} onClick={() => store.setArchived(id, !archived)}>
            {archived ? <><ArchiveRestore size={14} /> Restore</> : <><Archive size={14} /> Archive</>}
          </button>
          <button className={btnPrimary} disabled={archived}
            onClick={() => store.openDraft(id, request?.stage === 'received' ? 'thank_you' : request ? 'follow_up' : gifts.length ? 'renewal' : 'first_ask')}>
            <Mail size={14} /> Draft email
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 p-5">
          <p className="text-xs font-medium text-slate-600">Total given</p>
          <p className="mt-2 text-3xl font-semibold">{totalGiven ? usd(totalGiven) : '$0'}</p>
          <p className="mt-1 text-xs text-slate-500">Across {history.length} {history.length === 1 ? 'semester' : 'semesters'}</p>
        </div>
        <div className="rounded-xl border border-slate-200 p-5 md:col-span-2">
          <div className="flex items-start justify-between">
            <p className="text-xs font-medium text-slate-600">{store.semester.name} request</p>
            <div className="flex items-center gap-2">
              {request && <StageBadge stage={request.stage} />}
              {request && !archived && (
                <button onClick={() => setEditRequest(true)} className="flex items-center gap-1 text-[11px] font-medium text-green-700 hover:text-green-800"><Pencil size={11} /> Edit</button>
              )}
            </div>
          </div>
          {request ? (
            <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-3xl font-semibold">{usd(request.amount)}</p>
                <p className="mt-1 text-xs text-slate-500">{request.purpose} · Owner: {memberName(request.ownerId)}</p>
              </div>
              <label className="text-xs text-slate-600">
                <span className="mb-1 block">Move to stage</span>
                <select className={`${inputBase} w-40`} value={request.stage} disabled={archived}
                  onChange={(e) => store.moveRequest(request.id, e.target.value as Stage)}>
                  {stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
            </div>
          ) : (
            <div className="mt-3 flex items-center justify-between gap-4">
              <p className="text-sm text-slate-500">No ask yet this semester.</p>
              <button className={btnSecondary} disabled={archived} onClick={() => setRequestOpen(true)}><Plus size={14} /> Create request</button>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-3">
          <Card title="Follow-ups" subtitle="Next steps so this lead never goes cold">
            <form onSubmit={addTask} className="flex flex-wrap gap-2 border-t border-slate-100 px-5 py-3">
              <input className={`${inputBase} min-w-52 flex-1`} placeholder="Add a next step…" value={task}
                onChange={(e) => setTask(e.target.value)} aria-label="New follow-up" disabled={archived} />
              <input type="date" className={`${inputBase} w-40`} value={dueOn} onChange={(e) => setDueOn(e.target.value)} aria-label="Due date" disabled={archived} />
              <button className={btnPrimary} disabled={archived || !task.trim()}><Plus size={14} /> Add</button>
            </form>
            {tasks.length === 0 ? (
              <EmptyState title="No follow-ups yet" />
            ) : (
              <ul className="border-t border-slate-100">
                {tasks.map((f) => {
                  const due = dueInfo(f.dueOn, f.done)
                  return (
                    <li key={f.id} className="flex items-center gap-3 border-b border-slate-100 px-5 py-3 last:border-0">
                      <input type="checkbox" checked={f.done} onChange={() => store.toggleFollowUp(f.id)} aria-label={`Mark “${f.task}” done`}
                        className="h-4 w-4 rounded border-slate-300 accent-green-700" />
                      <div className={`flex-1 ${f.done ? 'opacity-50 line-through' : ''}`}>
                        <p className="text-xs font-medium">{f.task}</p>
                        <p className="text-[11px] text-slate-500">{memberName(f.assigneeId)}</p>
                      </div>
                      <span className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] ${dueStyle[due.tone]}`}><Clock size={11} /> {due.label}</span>
                      {!archived && <button aria-label={`Edit “${f.task}”`} onClick={() => setEditFollowUpId(f.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={13} /></button>}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>

          <Card title="Notes" subtitle="Anything the next officer should know">
            <div className="px-5 pb-5">
              <textarea rows={4} className={inputClass} disabled={archived}
                value={notesDraft ?? company.notes}
                onChange={(e) => setNotesDraft(e.target.value)}
                onBlur={() => { if (notesDraft !== null) { store.updateCompany(id, { notes: notesDraft }); setNotesDraft(null) } }}
                placeholder="Preferences, promises, what worked last time…" />
              <p className="mt-1 text-[11px] text-slate-500">Saves when you click away.</p>
            </div>
          </Card>
        </div>

        <div className="space-y-4 lg:col-span-2">
          <Card title="Contacts" action={<button className={linkClass} disabled={archived} onClick={() => setContactOpen(true)}><Plus size={12} /> Add</button>}>
            {contacts.length === 0 ? (
              <EmptyState title="No contacts yet" />
            ) : (
              <ul className="border-t border-slate-100">
                {contacts.map((p) => (
                  <li key={p.id} className={`border-b border-slate-100 px-5 py-3 last:border-0 ${p.isActive ? '' : 'opacity-60'}`}>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-semibold">{p.name}</p>
                      <div className="flex gap-1">
                        {p.isPrimary && <span className="rounded-md bg-green-50 px-1.5 py-0.5 text-[10px] font-medium text-green-700">Primary</span>}
                        {!p.isActive && <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">Inactive</span>}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500">{p.title}</p>
                    {p.email && <a href={`mailto:${p.email}`} className="text-[11px] text-green-700 hover:underline">{p.email}</a>}
                    {!archived && (
                      <div className="mt-1.5 flex gap-3 text-[11px]">
                        {!p.isPrimary && p.isActive && (
                          <button className="flex items-center gap-1 text-slate-500 hover:text-slate-900" onClick={() => store.setPrimaryContact(p.id)}>
                            <Star size={11} /> Make primary
                          </button>
                        )}
                        <button className="flex items-center gap-1 text-slate-500 hover:text-slate-900" onClick={() => setEditContactId(p.id)}>
                          <Pencil size={11} /> Edit
                        </button>
                        <button className="text-slate-500 hover:text-slate-900" onClick={() => store.toggleContactActive(p.id)}>
                          {p.isActive ? 'Mark inactive' : 'Mark active'}
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Giving history">
            {history.length === 0 ? (
              <EmptyState title="No gifts recorded yet" />
            ) : (
              <ul className="border-t border-slate-100">
                {history.map((g, i) => (
                  <li key={`${g.semesterName}-${i}`} className="flex justify-between border-b border-slate-100 px-5 py-2.5 text-xs last:border-0">
                    <span className="text-slate-600">{g.semesterName}</span>
                    <span className="font-semibold">{usd(g.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recent activity">
            {activity.length === 0 ? (
              <EmptyState title="No activity yet" />
            ) : (
              <ul className="border-t border-slate-100">
                {activity.map((a) => (
                  <li key={a.id} className="border-b border-slate-100 px-5 py-2.5 last:border-0">
                    <p className="text-xs"><b className="font-semibold">{memberName(a.actorId)}</b> {a.text}</p>
                    <p className="text-[11px] text-slate-400">{fmtDateTime(a.at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>

      {editCompany && <EditCompanyModal companyId={id} onClose={() => setEditCompany(false)} />}
      {editRequest && request && <EditRequestModal requestId={request.id} onClose={() => setEditRequest(false)} />}
      {editFollowUpId && tasks.find((t) => t.id === editFollowUpId) && (
        <EditFollowUpModal followUp={tasks.find((t) => t.id === editFollowUpId)!} onClose={() => setEditFollowUpId(null)} />
      )}
      {editContactId && contacts.find((c) => c.id === editContactId) && (
        <EditContactModal contact={contacts.find((c) => c.id === editContactId)!} onClose={() => setEditContactId(null)} />
      )}
      {contactOpen && <ContactModal companyId={id} onClose={() => setContactOpen(false)} />}
      {requestOpen && <RequestModal companyId={id} defaultTier={company.tier} onClose={() => setRequestOpen(false)} />}
    </div>
  )
}

function ContactModal({ companyId, onClose }: { companyId: string; onClose: () => void }) {
  const { addContact } = useStore()
  const [f, setF] = useState({ name: '', title: '', email: '', phone: '', isPrimary: false })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return
    addContact({ companyId, name: f.name.trim(), title: f.title.trim(), email: f.email.trim(), phone: f.phone.trim(), isPrimary: f.isPrimary, isActive: true })
    onClose()
  }
  return (
    <Modal title="Add contact" onClose={onClose}
      footer={<><button className={btnSecondary} onClick={onClose}>Cancel</button><button form="contact-form" className={btnPrimary} disabled={!f.name.trim()}>Add contact</button></>}>
      <form id="contact-form" onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Name"><input autoFocus className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Title"><input className={inputClass} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Email"><input type="email" className={inputClass} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Phone"><input className={inputClass} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <label className="col-span-2 flex items-center gap-2 text-xs text-slate-700">
          <input type="checkbox" className="accent-green-700" checked={f.isPrimary} onChange={(e) => setF({ ...f, isPrimary: e.target.checked })} />
          Make this the primary contact
        </label>
      </form>
    </Modal>
  )
}

export function RequestModal({ companyId, defaultTier = 'unknown', onClose }: { companyId?: string; defaultTier?: Tier; onClose: () => void }) {
  const { data, addRequest } = useStore()
  const withoutRequest = data.companies
    .filter((c) => !c.archivedAt && !data.requests.some((r) => r.companyId === c.id && r.semesterId === data.currentSemesterId))
    .sort((a, b) => a.name.localeCompare(b.name))
  const [f, setF] = useState({ companyId: companyId ?? withoutRequest[0]?.id ?? '', amount: '', purpose: '', tier: defaultTier, stage: 'prospect' as Stage })
  const amount = Number(f.amount)
  const valid = !!f.companyId && f.amount !== '' && amount >= 0
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    addRequest({ companyId: f.companyId, amount, purpose: f.purpose, tier: f.tier, stage: f.stage })
    onClose()
  }
  return (
    <Modal title="New sponsorship request" subtitle={`For the ${data.semesters.find((s) => s.id === data.currentSemesterId)?.name} semester`} onClose={onClose}
      footer={<><button className={btnSecondary} onClick={onClose}>Cancel</button><button form="request-form" className={btnPrimary} disabled={!valid}>Create request</button></>}>
      {withoutRequest.length === 0 && !companyId ? (
        <p className="text-sm text-slate-600">Every active company already has a request this semester. Add a new company first.</p>
      ) : (
        <form id="request-form" onSubmit={submit} className="grid grid-cols-2 gap-3">
          {!companyId && (
            <div className="col-span-2">
              <Field label="Company">
                <select className={inputClass} value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })}>
                  {withoutRequest.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            </div>
          )}
          <Field label="Ask amount"><input autoFocus type="number" min={0} step={50} className={inputClass} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} placeholder="$0" /></Field>
          <Field label="Event or purpose"><input className={inputClass} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} /></Field>
          <Field label="Tier">
            <select className={inputClass} value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value as Tier })}>
              {tiers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Stage">
            <select className={inputClass} value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Stage })}>
              {stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
        </form>
      )}
    </Modal>
  )
}
