import { useMemo, useState } from 'react'
import { Copy, Check, Mail } from 'lucide-react'
import { Modal, Field } from './ui'
import { useStore } from '../store/context'
import type { DataState, DraftKind } from '../store/context'
import type { Member } from '../data/mock'
import { btnPrimary, btnSecondary, inputClass, usd } from '../lib/format'

const kinds: { id: DraftKind; label: string }[] = [
  { id: 'first_ask', label: 'First ask' },
  { id: 'follow_up', label: 'Follow-up' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'thank_you', label: 'Thank you' },
]

// Builds a personalized draft from the company's history.
function buildDraft(data: DataState, companyId: string, kind: DraftKind, sender: Member, semesterName: string) {
  const company = data.companies.find((c) => c.id === companyId)
  if (!company) return { to: '', subject: '', body: '' }
  const contact = data.contacts.find((c) => c.companyId === companyId && c.isPrimary && c.isActive)
    ?? data.contacts.find((c) => c.companyId === companyId && c.isActive)
  const first = contact?.name.split(' ')[0] ?? 'there'
  const request = data.requests.find((r) => r.companyId === companyId && r.semesterId === data.currentSemesterId)
  const gifts = data.pastGifts.filter((g) => g.companyId === companyId)
  const lastGift = gifts[gifts.length - 1]
  const purpose = request?.purpose.toLowerCase() ?? 'our upcoming events'
  const ask = request ? ` A contribution of ${usd(request.amount)} would` : ' Your support would'
  const sign = `\n\nBest,\n${sender.name}\n${sender.title}, ${data.orgName}`

  switch (kind) {
    case 'first_ask':
      return {
        to: contact?.email ?? '',
        subject: `${data.orgName} × ${company.name}: ${semesterName} partnership`,
        body: `Hi ${first},\n\nI'm reaching out from ${data.orgName}, a student organization at UT Dallas. We're planning our ${purpose} this ${semesterName} and think ${company.name} would be a great fit as a sponsor.${ask} help us reach more students, and we'd recognize ${company.name} with logo placement, a table at the event and a shout-out on our social channels.\n\nWould you be open to a quick call next week?${sign}`,
      }
    case 'follow_up':
      return {
        to: contact?.email ?? '',
        subject: `Following up: ${data.orgName} ${semesterName} sponsorship`,
        body: `Hi ${first},\n\nI wanted to follow up on my earlier note about sponsoring our ${purpose}. I know things get busy, so I'm happy to send a one-page summary or set up a short call, whichever is easier for you.\n\nThanks for considering it!${sign}`,
      }
    case 'renewal':
      return {
        to: contact?.email ?? '',
        subject: `Partnering again this ${semesterName}?`,
        body: `Hi ${first},\n\n${lastGift ? `Thank you again for ${company.name}'s ${usd(lastGift.amount)} sponsorship in ${lastGift.semesterName}. It made a real difference for our members.` : `Thank you again for supporting ${data.orgName} in the past.`}\n\nWe're planning our ${semesterName} events now and would love to have ${company.name} back as a partner. I can share what we have planned and the sponsorship options whenever works for you.${sign}`,
      }
    case 'thank_you':
      return {
        to: contact?.email ?? '',
        subject: `Thank you from ${data.orgName}`,
        body: `Hi ${first},\n\nOn behalf of everyone at ${data.orgName}, thank you for ${company.name}'s ${request ? `${usd(request.amount)} ` : ''}sponsorship${request ? ` of our ${purpose}` : ''}. We'll share photos and a short recap after the event so you can see the impact.\n\nWe're grateful for your support.${sign}`,
      }
  }
}

export default function DraftEmailModal() {
  const { draft, closeDraft, data, currentUser, semester, logActivity } = useStore()
  const activeCompanies = data.companies.filter((c) => !c.archivedAt).sort((a, b) => a.name.localeCompare(b.name))
  const [companyId, setCompanyId] = useState(draft?.companyId ?? activeCompanies[0]?.id ?? '')
  const [kind, setKind] = useState<DraftKind>(draft?.kind ?? 'first_ask')
  const generated = useMemo(
    () => buildDraft(data, companyId, kind, currentUser, semester.name),
    [data, companyId, kind, currentUser, semester.name],
  )
  const [edits, setEdits] = useState<{ key: string; subject: string; body: string } | null>(null)
  const key = `${companyId}:${kind}`
  const subject = edits?.key === key ? edits.subject : generated.subject
  const body = edits?.key === key ? edits.body : generated.body
  const [copied, setCopied] = useState(false)
  const company = data.companies.find((c) => c.id === companyId)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
      logActivity(`drafted a ${kinds.find((k) => k.id === kind)?.label.toLowerCase()} email to ${company?.name ?? 'a company'}`, companyId)
    } catch {
      setCopied(false)
    }
  }

  const mailto = `mailto:${encodeURIComponent(generated.to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

  return (
    <Modal
      wide
      title="Draft an email"
      subtitle="Built from the company's history. Review and edit before you send. AI drafting is coming soon."
      onClose={closeDraft}
      footer={
        <>
          <button type="button" className={btnSecondary} onClick={copy}>
            {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy'}
          </button>
          <a href={mailto} className={btnPrimary}><Mail size={14} /> Open in email</a>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Company">
            <select className={inputClass} value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
              {activeCompanies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Type">
            <select className={inputClass} value={kind} onChange={(e) => setKind(e.target.value as DraftKind)}>
              {kinds.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}
            </select>
          </Field>
        </div>
        <Field label="To">
          <input readOnly className={`${inputClass} bg-slate-50`} value={generated.to || 'No active contact on file'} />
        </Field>
        <Field label="Subject">
          <input className={inputClass} value={subject} onChange={(e) => setEdits({ key, subject: e.target.value, body })} />
        </Field>
        <Field label="Message">
          <textarea rows={11} className={`${inputClass} font-[inherit] leading-relaxed`} value={body}
            onChange={(e) => setEdits({ key, subject, body: e.target.value })} />
        </Field>
      </div>
    </Modal>
  )
}
