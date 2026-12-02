import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useStore } from '../store/context'
import { EmptyState, PageHeader } from '../components/ui'
import { fmtDate, inputBase } from '../lib/format'

export default function Activity() {
  const { data } = useStore()
  const [who, setWho] = useState('all')
  const memberName = (id: string | null) => data.members.find((m) => m.id === id)?.name ?? 'Someone'
  const companyName = (id?: string) => data.companies.find((c) => c.id === id)?.name

  const entries = data.activity
    .filter((a) => who === 'all' || a.actorId === who)
    .slice()
    .sort((a, b) => b.at.localeCompare(a.at))

  // Group entries by day.
  const groups: { day: string; items: typeof entries }[] = []
  for (const e of entries) {
    const day = e.at.slice(0, 10)
    const last = groups[groups.length - 1]
    if (last && last.day === day) last.items.push(e)
    else groups.push({ day, items: [e] })
  }

  return (
    <div>
      <PageHeader
        title="Activity"
        subtitle="Who changed what, and when. The record that survives every handoff."
        actions={
          <select className={`${inputBase} w-52`} value={who} onChange={(e) => setWho(e.target.value)} aria-label="Filter by member">
            <option value="all">Everyone</option>
            {data.members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        }
      />
      {groups.length === 0 ? (
        <section className="rounded-xl border border-slate-200"><EmptyState title="No activity yet" /></section>
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.day}>
              <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                {fmtDate(g.day, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}
              </h2>
              <ol className="relative ml-2 border-l border-slate-200">
                {g.items.map((a) => (
                  <li key={a.id} className="mb-4 ml-5 last:mb-0">
                    <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-green-600" />
                    <p className="text-sm text-slate-700">
                      <b className="font-semibold text-slate-900">{memberName(a.actorId)}</b> {a.text}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(a.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                      {a.companyId && companyName(a.companyId) && (
                        <> · <Link to={`/companies/${a.companyId}`} className="text-green-700 hover:underline">{companyName(a.companyId)}</Link></>
                      )}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
