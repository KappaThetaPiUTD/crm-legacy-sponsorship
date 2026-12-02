import { useState } from 'react'
import type { DragEvent } from 'react'
import { Link } from 'react-router-dom'
import { LayoutGrid, Pencil, Plus, Rows3 } from 'lucide-react'
import { EditRequestModal } from '../components/EditModals'
import { useStore } from '../store/context'
import { Avatar, PageHeader, StageBadge, TierBadge } from '../components/ui'
import { RequestModal } from './CompanyDetail'
import type { Stage } from '../data/mock'
import { btnPrimary, fmtDate, inputBase, stages, usd } from '../lib/format'

export default function Pipeline() {
  const { data, stats, moveRequest } = useStore()
  const [view, setView] = useState<'board' | 'table'>('board')
  const [dragging, setDragging] = useState<string | null>(null)
  const [over, setOver] = useState<Stage | null>(null)
  const [newOpen, setNewOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [sort, setSort] = useState<'amount' | 'company' | 'stage'>('stage')

  const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? ''
  const ownerName = (id: string | null) => data.members.find((m) => m.id === id)?.name ?? 'Unassigned'

  const onDrop = (e: DragEvent, stage: Stage) => {
    e.preventDefault()
    const id = e.dataTransfer.getData('text/plain') || dragging
    if (id) moveRequest(id, stage)
    setDragging(null)
    setOver(null)
  }

  const stageIndex = (s: Stage) => stages.findIndex((x) => x.id === s)
  const tableRows = [...stats.requests].sort((a, b) =>
    sort === 'amount' ? b.amount - a.amount
      : sort === 'company' ? companyName(a.companyId).localeCompare(companyName(b.companyId))
        : stageIndex(a.stage) - stageIndex(b.stage))

  return (
    <div>
      <PageHeader
        title="Sponsorship pipeline"
        subtitle={`Move requests forward from first outreach to payment. ${stats.activeRequests} requests · ${usd(stats.potential)} total.`}
        actions={
          <>
            <div className="flex rounded-lg border border-slate-200 p-0.5" role="group" aria-label="View">
              {([['board', LayoutGrid, 'Board'], ['table', Rows3, 'Table']] as const).map(([v, Icon, label]) => (
                <button key={v} onClick={() => setView(v)} aria-pressed={view === v}
                  className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium ${view === v ? 'bg-slate-100 text-slate-900' : 'text-slate-500'}`}>
                  <Icon size={14} /> {label}
                </button>
              ))}
            </div>
            <button className={btnPrimary} onClick={() => setNewOpen(true)}><Plus size={14} /> New request</button>
          </>
        }
      />

      {view === 'board' ? (
        <div className="grid grid-cols-5 gap-3">
          {stats.pipeline.map((col) => {
            const cards = stats.requests.filter((r) => r.stage === col.id)
            return (
              <section
                key={col.id}
                onDragOver={(e) => { e.preventDefault(); setOver(col.id) }}
                onDragLeave={() => setOver((o) => (o === col.id ? null : o))}
                onDrop={(e) => onDrop(e, col.id)}
                className={`flex min-h-[28rem] flex-col rounded-xl border-t-2 bg-slate-50 p-2.5 transition-colors ${over === col.id ? 'bg-green-50 ring-2 ring-green-600/30' : ''}`}
                style={{ borderTopColor: col.color }}
                aria-label={`${col.label} column`}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <p className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: col.color }} />{col.label}
                  </p>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[11px] text-slate-500">{col.count}</span>
                </div>
                <p className="mb-3 px-1 text-[11px] text-slate-500">{usd(col.amount)}</p>
                <div className="flex flex-1 flex-col gap-2">
                  {cards.map((r) => (
                    <article
                      key={r.id}
                      draggable
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', r.id); e.dataTransfer.effectAllowed = 'move'; setDragging(r.id) }}
                      onDragEnd={() => { setDragging(null); setOver(null) }}
                      className={`cursor-grab rounded-lg border border-slate-200 bg-white p-3 shadow-sm active:cursor-grabbing ${dragging === r.id ? 'opacity-40' : ''}`}
                      style={{ borderLeft: `3px solid ${col.color}` }}
                    >
                      <div className="flex items-start justify-between">
                        <Avatar name={companyName(r.companyId)} size="sm" />
                        <button aria-label={`Edit ${companyName(r.companyId)} request`} onClick={() => setEditingId(r.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={13} /></button>
                      </div>
                      <Link to={`/companies/${r.companyId}`} className="mt-2 block text-xs font-semibold hover:underline">{companyName(r.companyId)}</Link>
                      <p className="text-[11px] text-slate-500">{r.purpose}</p>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2">
                        <span className="text-xs font-semibold">{usd(r.amount)}</span>
                        <span className="text-[10px] text-slate-500">{ownerName(r.ownerId)}</span>
                      </div>
                      <select
                        aria-label={`Move ${companyName(r.companyId)} to another stage`}
                        value={r.stage}
                        onChange={(e) => moveRequest(r.id, e.target.value as Stage)}
                        className="mt-2 w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600"
                      >
                        {stages.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                      </select>
                    </article>
                  ))}
                  {cards.length === 0 && (
                    <p className="rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-[11px] text-slate-400">Drop a request here</p>
                  )}
                </div>
              </section>
            )
          })}
        </div>
      ) : (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-end gap-2 border-b border-slate-100 p-3">
            <label className="text-xs text-slate-500" htmlFor="sort">Sort by</label>
            <select id="sort" className={`${inputBase} w-36 py-1.5 text-xs`} value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
              <option value="stage">Stage</option>
              <option value="amount">Amount</option>
              <option value="company">Company</option>
            </select>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3 font-medium">Company</th>
                <th className="px-3 py-3 font-medium">Purpose</th>
                <th className="px-3 py-3 font-medium">Tier</th>
                <th className="px-3 py-3 font-medium">Stage</th>
                <th className="px-3 py-3 font-medium">Owner</th>
                <th className="px-3 py-3 font-medium">Updated</th>
                <th className="px-3 py-3 text-right font-medium">Amount</th>
                <th className="px-3 py-3"><span className="sr-only">Edit</span></th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map((r) => (
                <tr key={r.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3"><Link to={`/companies/${r.companyId}`} className="font-semibold hover:underline">{companyName(r.companyId)}</Link></td>
                  <td className="px-3 py-3 text-slate-600">{r.purpose}</td>
                  <td className="px-3 py-3"><TierBadge tier={r.tier} /></td>
                  <td className="px-3 py-3"><StageBadge stage={r.stage} /></td>
                  <td className="px-3 py-3 text-slate-600">{ownerName(r.ownerId)}</td>
                  <td className="px-3 py-3 text-slate-500">{fmtDate(r.updatedOn)}</td>
                  <td className="px-3 py-3 text-right font-semibold">{usd(r.amount)}</td>
                  <td className="px-3 py-3 text-right"><button aria-label={`Edit ${companyName(r.companyId)} request`} onClick={() => setEditingId(r.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={13} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      {newOpen && <RequestModal onClose={() => setNewOpen(false)} />}
      {editingId && <EditRequestModal requestId={editingId} onClose={() => setEditingId(null)} />}
    </div>
  )
}
