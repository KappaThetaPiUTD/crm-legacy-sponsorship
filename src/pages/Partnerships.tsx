import { Link } from 'react-router-dom'
import { Mail } from 'lucide-react'
import { useStore, deliverablesFor } from '../store/context'
import { Avatar, EmptyState, PageHeader, TierBadge } from '../components/ui'
import { btnSecondary, usd } from '../lib/format'

export default function Partnerships() {
  const { data, stats, toggleDeliverable, openDraft } = useStore()
  const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? ''

  return (
    <div>
      <PageHeader
        title="Partnerships"
        subtitle={`Sponsors who have paid this ${stats.semester.name}, and what we promised them in return.`}
      />
      {stats.partnerships.length === 0 ? (
        <section className="rounded-xl border border-slate-200">
          <EmptyState title="No partnerships yet" body="Move a request to Received in the pipeline to start tracking its deliverables." />
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {stats.partnerships.map((r) => {
            const items = deliverablesFor(data, r.id)
            const done = items.filter((i) => i.done).length
            const pct = items.length ? Math.round((done / items.length) * 100) : 0
            return (
              <section key={r.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={companyName(r.companyId)} dark />
                    <div>
                      <Link to={`/companies/${r.companyId}`} className="text-sm font-semibold hover:underline">{companyName(r.companyId)}</Link>
                      <p className="text-xs text-slate-500">{r.purpose}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-lg font-semibold">{usd(r.amount)}</p>
                    <TierBadge tier={r.tier} />
                  </div>
                </div>

                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-[11px] text-slate-500">
                    <span>Deliverables</span>
                    <span>{done} of {items.length} done</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-green-600 transition-all" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <ul className="mt-4 space-y-2">
                  {items.map((d) => (
                    <li key={d.id}>
                      <label className="flex cursor-pointer items-center gap-2.5 text-xs">
                        <input type="checkbox" checked={d.done} onChange={() => toggleDeliverable(r.id, d.id)} className="h-4 w-4 accent-green-700" />
                        <span className={d.done ? 'text-slate-400 line-through' : 'text-slate-700'}>{d.label}</span>
                      </label>
                    </li>
                  ))}
                </ul>

                <button className={`${btnSecondary} mt-5 w-full`} onClick={() => openDraft(r.companyId, 'thank_you')}>
                  <Mail size={14} /> Draft thank-you email
                </button>
              </section>
            )
          })}
        </div>
      )}
    </div>
  )
}
