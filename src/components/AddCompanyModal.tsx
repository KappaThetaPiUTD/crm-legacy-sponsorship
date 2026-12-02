import { useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Modal, Field } from './ui'
import { useStore } from '../store/context'
import { btnPrimary, btnSecondary, inputClass, tiers } from '../lib/format'
import type { Tier } from '../data/mock'

export default function AddCompanyModal() {
  const { setAddCompanyOpen, addCompany, data } = useStore()
  const navigate = useNavigate()
  const [form, setForm] = useState({
    name: '', industry: '', website: '', location: '', tier: 'unknown' as Tier,
    contactName: '', contactTitle: '', contactEmail: '', askAmount: '', purpose: '',
  })
  const [error, setError] = useState('')
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value })
  const close = () => setAddCompanyOpen(false)

  const [saving, setSaving] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const name = form.name.trim()
    if (!name) return setError('Company name is required.')
    const existing = data.companies.find((c) => c.name.toLowerCase() === name.toLowerCase())
    if (existing) return setError(`${existing.name} is already in your companies.`)
    const amount = Number(form.askAmount || 0)
    if (Number.isNaN(amount) || amount < 0) return setError('Ask amount must be zero or more.')
    setSaving(true)
    try {
      const id = await addCompany({ ...form, name, askAmount: amount })
      close()
      navigate(`/companies/${id}`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not add the company.')
      setSaving(false)
    }
  }

  return (
    <Modal
      title="Add company"
      subtitle="Every company becomes a permanent record for future officers."
      onClose={close}
      footer={
        <>
          <button type="button" className={btnSecondary} onClick={close}>Cancel</button>
          <button type="submit" form="add-company" className={btnPrimary} disabled={saving}>{saving ? 'Adding…' : 'Add company'}</button>
        </>
      }
    >
      <form id="add-company" onSubmit={(e) => void submit(e)} className="space-y-4">
        <Field label="Company name">
          <input autoFocus className={inputClass} value={form.name} onChange={set('name')} placeholder="e.g. Texas Instruments" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Industry"><input className={inputClass} value={form.industry} onChange={set('industry')} placeholder="Technology" /></Field>
          <Field label="Location"><input className={inputClass} value={form.location} onChange={set('location')} placeholder="Dallas, TX" /></Field>
          <Field label="Website"><input className={inputClass} value={form.website} onChange={set('website')} placeholder="example.com" /></Field>
          <Field label="Tier">
            <select className={inputClass} value={form.tier} onChange={set('tier')}>
              {tiers.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          </Field>
        </div>
        <div className="rounded-xl bg-slate-50 p-4">
          <p className="mb-3 text-xs font-semibold text-slate-700">Primary contact <span className="font-normal text-slate-500">(optional)</span></p>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Name"><input className={inputClass} value={form.contactName} onChange={set('contactName')} /></Field>
            <Field label="Title"><input className={inputClass} value={form.contactTitle} onChange={set('contactTitle')} /></Field>
            <div className="col-span-2">
              <Field label="Email"><input type="email" className={inputClass} value={form.contactEmail} onChange={set('contactEmail')} /></Field>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Ask amount" hint="Leave blank to add the company without a request.">
            <input type="number" min={0} step={50} className={inputClass} value={form.askAmount} onChange={set('askAmount')} placeholder="$0" />
          </Field>
          <Field label="Event or purpose"><input className={inputClass} value={form.purpose} onChange={set('purpose')} placeholder="Career night" /></Field>
        </div>
        {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
      </form>
    </Modal>
  )
}
