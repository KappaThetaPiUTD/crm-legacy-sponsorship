import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { Clock, Pencil, Plus } from 'lucide-react'
import { EditFollowUpModal } from '../components/EditModals'
import { useStore } from '../store/context'
import { Avatar, EmptyState, Field, Modal, PageHeader } from '../components/ui'
import { TODAY } from '../data/mock'
import { addDays, btnPrimary, btnSecondary, dueInfo, dueStyle, fmtDate, inputClass } from '../lib/format'

type Tab = 'mine' | 'all' | 'done'

export default function FollowUps() {
  const { data, currentUser, toggleFollowUp } = useStore()
  const [tab, setTab] = useState<Tab>('mine')
  const [newOpen, setNewOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = data.followUps.find((f) => f.id === editingId)
  const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? ''
  const memberName = (id: string | null) => data.members.find((m) => m.id === id)?.name ?? 'Unassigned'

  const mine = data.followUps.filter((f) => !f.done && f.assigneeId === currentUser.id)
  const open = data.followUps.filter((f) => !f.done)
  const done = data.followUps.filter((f) => f.done)
  const list = (tab === 'mine' ? mine : tab === 'all' ? open : done)
    .slice()
    .sort((a, b) => (tab === 'done' ? (b.completedOn ?? '').localeCompare(a.completedOn ?? '') : a.dueOn.localeCompare(b.dueOn)))

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'mine', label: 'My tasks', count: mine.length },
    { id: 'all', label: 'All tasks', count: open.length },
    { id: 'done', label: 'Completed', count: done.length },
  ]

  return (
    <div>
      <PageHeader
        title="Follow-ups"
        subtitle="Keep every sponsor conversation moving."
        actions={<button className={btnPrimary} onClick={() => setNewOpen(true)}><Plus size={14} /> New follow-up</button>}
      />

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex gap-5 border-b border-slate-100 px-5" role="tablist">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={`-mb-px flex items-center gap-1.5 border-b-2 py-3 text-xs font-medium ${tab === t.id ? 'border-green-700 text-green-800' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>
              {t.label}
              <span className={`rounded-full px-1.5 text-[10px] ${tab === t.id ? 'bg-green-100 text-green-800' : 'bg-slate-100 text-slate-500'}`}>{t.count}</span>
            </button>
          ))}
        </div>

        {list.length === 0 ? (
          <EmptyState title={tab === 'done' ? 'Nothing completed yet' : "You're all caught up"} body={tab === 'done' ? undefined : 'New follow-ups will show up here.'} />
        ) : (
          <ul>
            {list.map((f) => {
              const due = dueInfo(f.dueOn, f.done)
              return (
                <li key={f.id} className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5 last:border-0">
                  <input type="checkbox" checked={f.done} onChange={() => toggleFollowUp(f.id)} aria-label={`Mark “${f.task}” ${f.done ? 'not done' : 'done'}`}
                    className="h-4 w-4 rounded border-slate-300 accent-green-700" />
                  <Avatar name={companyName(f.companyId)} />
                  <div className={`min-w-0 flex-1 ${f.done ? 'opacity-60' : ''}`}>
                    <p className={`text-xs font-semibold ${f.done ? 'line-through' : ''}`}>{f.task}</p>
                    <p className="text-[11px] text-slate-500">
                      <Link to={`/companies/${f.companyId}`} className="hover:underline">{companyName(f.companyId)}</Link> · Assigned to {memberName(f.assigneeId)}
                    </p>
                  </div>
                  <span className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] ${dueStyle[due.tone]}`}>
                    <Clock size={11} /> {f.done && f.completedOn ? `Done ${fmtDate(f.completedOn)}` : due.label}
                  </span>
                  <button aria-label={`Edit “${f.task}”`} onClick={() => setEditingId(f.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={13} /></button>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {newOpen && <NewFollowUpModal onClose={() => setNewOpen(false)} />}
      {editing && <EditFollowUpModal followUp={editing} onClose={() => setEditingId(null)} />}
    </div>
  )
}

function NewFollowUpModal({ onClose }: { onClose: () => void }) {
  const { data, currentUser, addFollowUp } = useStore()
  const companies = data.companies.filter((c) => !c.archivedAt).sort((a, b) => a.name.localeCompare(b.name))
  const [f, setF] = useState({ companyId: companies[0]?.id ?? '', task: '', dueOn: addDays(TODAY, 3), assigneeId: currentUser.id })
  const valid = !!f.companyId && !!f.task.trim() && !!f.dueOn
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    addFollowUp(f)
    onClose()
  }
  return (
    <Modal title="New follow-up" onClose={onClose}
      footer={<><button className={btnSecondary} onClick={onClose}>Cancel</button><button form="fu-form" className={btnPrimary} disabled={!valid}>Add follow-up</button></>}>
      <form id="fu-form" onSubmit={submit} className="space-y-3">
        <Field label="Company">
          <select className={inputClass} value={f.companyId} onChange={(e) => setF({ ...f, companyId: e.target.value })}>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Next step"><input autoFocus className={inputClass} value={f.task} onChange={(e) => setF({ ...f, task: e.target.value })} placeholder="e.g. Send the sponsorship packet" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Due date"><input type="date" className={inputClass} value={f.dueOn} onChange={(e) => setF({ ...f, dueOn: e.target.value })} /></Field>
          <Field label="Assign to">
            <select className={inputClass} value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}>
              {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </Field>
        </div>
      </form>
    </Modal>
  )
}
