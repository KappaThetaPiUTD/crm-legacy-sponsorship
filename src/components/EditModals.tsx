import { useState } from 'react'
import type { FormEvent } from 'react'
import { Trash2 } from 'lucide-react'
import { Field, Modal } from './ui'
import { useStore } from '../store/context'
import type { Contact, FollowUp, Stage, Tier } from '../data/mock'
import { btnPrimary, btnSecondary, inputClass, stages, tiers } from '../lib/format'

const footer = (formId: string, onClose: () => void, label = 'Save changes', disabled = false) => (
  <>
    <button type="button" className={btnSecondary} onClick={onClose}>Cancel</button>
    <button type="submit" form={formId} className={btnPrimary} disabled={disabled}>{label}</button>
  </>
)

export function EditFollowUpModal({ followUp, onClose }: { followUp: FollowUp; onClose: () => void }) {
  const { data, updateFollowUp, deleteFollowUp, toggleFollowUp } = useStore()
  const companies = data.companies.filter((c) => !c.archivedAt || c.id === followUp.companyId).sort((a, b) => a.name.localeCompare(b.name))
  const [f, setF] = useState({ task: followUp.task, dueOn: followUp.dueOn, assigneeId: followUp.assigneeId ?? '', companyId: followUp.companyId })
  const [confirming, setConfirming] = useState(false)
  const valid = !!f.task.trim() && !!f.dueOn

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    updateFollowUp(followUp.id, { task: f.task, dueOn: f.dueOn, assigneeId: f.assigneeId || null, companyId: f.companyId })
    onClose()
  }

  return (
    <Modal title="Edit follow-up" onClose={onClose}
      footer={
        <div className="flex w-full items-center justify-between">
          {confirming ? (
            <span className="flex items-center gap-2 text-xs text-slate-600">
              Delete this follow-up?
              <button type="button" className="font-semibold text-red-600 hover:underline" onClick={() => { deleteFollowUp(followUp.id); onClose() }}>Delete</button>
              <button type="button" className="text-slate-500 hover:underline" onClick={() => setConfirming(false)}>Keep</button>
            </span>
          ) : (
            <button type="button" className="flex items-center gap-1.5 text-xs font-medium text-red-600 hover:text-red-700" onClick={() => setConfirming(true)}>
              <Trash2 size={14} /> Delete
            </button>
          )}
          <div className="flex gap-3">{footer('edit-fu', onClose, 'Save changes', !valid)}</div>
        </div>
      }>
      <form id="edit-fu" onSubmit={submit} className="space-y-3">
        <Field label="Next step"><input autoFocus className={inputClass} value={f.task} onChange={(e) => setF({ ...f, task: e.target.value })} /></Field>
        <Field label="Company">
          <select className={inputClass} value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })}>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due date"><input type="date" className={inputClass} value={f.dueOn} onChange={(e) => setF({ ...f, dueOn: e.target.value })} /></Field>
          <Field label="Assigned to">
            <select className={inputClass} value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}>
              <option value="">Unassigned</option>
              {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 pt-1 text-xs text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={followUp.done} onChange={() => toggleFollowUp(followUp.id)} />
          Mark as done
        </label>
      </form>
    </Modal>
  )
}

export function EditRequestModal({ requestId, onClose }: { requestId: string; onClose: () => void }) {
  const { data, updateRequest, moveRequest } = useStore()
  const request = data.requests.find((r) => r.id === requestId)
  const [f, setF] = useState({
    amount: String(request?.amount ?? ''),
    purpose: request?.purpose ?? '',
    tier: (request?.tier ?? 'unknown') as Tier,
    ownerId: request?.ownerId ?? '',
    stage: (request?.stage ?? 'prospect') as Stage,
  })
  if (!request) return null
  const company = data.companies.find((c) => c.id === request.companyId)
  const amount = Number(f.amount)
  const valid = f.amount !== '' && !Number.isNaN(amount) && amount >= 0

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    if (f.stage !== request.stage) moveRequest(request.id, f.stage)
    updateRequest(request.id, { amount, purpose: f.purpose.trim() || 'General sponsorship', tier: f.tier, ownerId: f.ownerId || null })
    onClose()
  }

  return (
    <Modal title="Edit request" subtitle={company?.name} onClose={onClose} footer={footer('edit-req', onClose, 'Save changes', !valid)}>
      <form id="edit-req" onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Ask amount"><input autoFocus type="number" min={0} step={50} className={inputClass} value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Event or purpose"><input className={inputClass} value={f.purpose} onChange={(e) => setF({ ...f, purpose: e.target.value })} /></Field>
        <Field label="Stage">
          <select className={inputClass} value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value as Stage })}>
            {stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
        <Field label="Tier">
          <select className={inputClass} value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value as Tier })}>
            {tiers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </Field>
        <div className="col-span-2">
          <Field label="Owner">
            <select className={inputClass} value={f.ownerId} onChange={(e) => setF({ ...f, ownerId: e.target.value })}>
              <option value="">Unassigned</option>
              {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
      </form>
    </Modal>
  )
}

export function EditCompanyModal({ companyId, onClose }: { companyId: string; onClose: () => void }) {
  const { data, updateCompany } = useStore()
  const company = data.companies.find((c) => c.id === companyId)
  const [f, setF] = useState({
    name: company?.name ?? '', industry: company?.industry ?? '', website: company?.website ?? '',
    location: company?.location ?? '', tier: (company?.tier ?? 'unknown') as Tier,
  })
  const [error, setError] = useState('')
  if (!company) return null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const name = f.name.trim()
    if (!name) return setError('Company name is required.')
    if (data.companies.some((c) => c.id !== companyId && c.name.toLowerCase() === name.toLowerCase())) return setError(`Another company is already named ${name}.`)
    updateCompany(companyId, { name, industry: f.industry.trim(), website: f.website.trim(), location: f.location.trim(), tier: f.tier })
    onClose()
  }

  return (
    <Modal title="Edit company" onClose={onClose} footer={footer('edit-co', onClose)}>
      <form id="edit-co" onSubmit={submit} className="space-y-3">
        <Field label="Company name"><input autoFocus className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Industry"><input className={inputClass} value={f.industry} onChange={(e) => setF({ ...f, industry: e.target.value })} /></Field>
          <Field label="Location"><input className={inputClass} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} /></Field>
          <Field label="Website"><input className={inputClass} value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></Field>
          <Field label="Tier">
            <select className={inputClass} value={f.tier} onChange={(e) => setF({ ...f, tier: e.target.value as Tier })}>
              {tiers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </Field>
        </div>
        {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
      </form>
    </Modal>
  )
}

export function EditContactModal({ contact, onClose }: { contact: Contact; onClose: () => void }) {
  const { updateContact } = useStore()
  const [f, setF] = useState({ name: contact.name, title: contact.title, email: contact.email, phone: contact.phone, isPrimary: contact.isPrimary, isActive: contact.isActive })
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.name.trim()) return
    updateContact(contact.id, {
      name: f.name.trim(), title: f.title.trim(), email: f.email.trim(), phone: f.phone.trim(),
      isActive: f.isActive, isPrimary: f.isActive && f.isPrimary,
    })
    onClose()
  }
  return (
    <Modal title="Edit contact" onClose={onClose} footer={footer('edit-contact', onClose, 'Save changes', !f.name.trim())}>
      <form id="edit-contact" onSubmit={submit} className="grid grid-cols-2 gap-3">
        <Field label="Name"><input autoFocus className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Title"><input className={inputClass} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
        <Field label="Email"><input type="email" className={inputClass} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Phone"><input className={inputClass} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={f.isPrimary} disabled={!f.isActive} onChange={(e) => setF({ ...f, isPrimary: e.target.checked })} />
          Primary contact
        </label>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input type="checkbox" className="h-4 w-4 accent-green-700" checked={f.isActive} onChange={(e) => setF({ ...f, isActive: e.target.checked, isPrimary: e.target.checked && f.isPrimary })} />
          Still at this company
        </label>
      </form>
    </Modal>
  )
}
