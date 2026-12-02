import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Download, Pencil, Plus, TrendingUp, CheckCircle2, GitBranch, FileText, Mail, Target, Clock, ArrowRight, AlertTriangle } from 'lucide-react'
import { useStore } from '../store/context'
import { Avatar, Card } from '../components/ui'
import { EditFollowUpModal } from '../components/EditModals'
import { useState } from 'react'
import { TODAY } from '../data/mock'
import { btnPrimary, btnSecondary, downloadCsv, dueInfo, dueStyle, fmtDate, linkClass, stageMeta, usd } from '../lib/format'

function StatCard({ label, value, note, icon: Icon, tint }: {
  label: string; value: string; note: ReactNode; icon: typeof TrendingUp; tint: string
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between">
        <p className="text-xs font-medium text-slate-600">{label}</p>
        <span className={`flex h-8 w-8 items-center justify-center rounded-lg ${tint}`}><Icon size={16} /></span>
      </div>
      <p className="mt-3 text-3xl font-semibold">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{note}</p>
    </div>
  )
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Dashboard() {
  const { data, stats, currentUser, toggleFollowUp, setAddCompanyOpen, openDraft } = useStore()
  const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? ''
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = data.followUps.find((f) => f.id === editingId)

  // Open tasks plus anything checked off today, so a checked box doesn't vanish instantly.
  const myTasks = data.followUps
    .filter((f) => f.assigneeId === currentUser.id && (!f.done || f.completedOn === TODAY))
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
    .slice(0, 4)

  const pct = (n: number) => (stats.goal ? Math.min((n / stats.goal) * 100, 100) : 0)
  const maxCount = Math.max(...stats.pipeline.map((p) => p.count), 1)
  const change = stats.receivedChange

  const exportCsv = () => {
    downloadCsv(`evergreen-${stats.semester.name.replace(' ', '-').toLowerCase()}.csv`, [
      ['Company', 'Stage', 'Amount', 'Tier', 'Purpose', 'Owner', 'Last updated'],
      ...stats.requests.map((r) => [
        companyName(r.companyId), stageMeta(r.stage).label, r.amount, r.tier, r.purpose,
        data.members.find((m) => m.id === r.ownerId)?.name ?? '', r.updatedOn,
      ]),
    ])
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 flex items-center gap-2 text-xs font-medium tracking-wide text-green-700">
            <span className="h-1.5 w-1.5 rounded-full bg-green-600" />
            {stats.semester.name.toUpperCase()} SEMESTER
          </p>
          <h1 className="text-3xl font-medium tracking-tight">{greeting()}, {data.orgName}</h1>
          <p className="mt-1 text-sm text-slate-500">Here's what's happening with your sponsorships today.</p>
        </div>
        <div className="flex gap-3">
          <button onClick={exportCsv} className={btnSecondary}><Download size={14} /> Export</button>
          <button onClick={() => setAddCompanyOpen(true)} className={btnPrimary}><Plus size={14} /> Add company</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label="Received this semester" value={usd(stats.received)} icon={TrendingUp} tint="bg-green-50 text-green-600"
          note={stats.history.lastSemesterReceived
            ? <><span className={`font-medium ${change >= 0 ? 'text-green-700' : 'text-red-600'}`}>{change >= 0 ? '↑' : '↓'} {Math.abs(change).toFixed(1)}%</span> from {stats.history.lastSemesterName}</>
            : 'First semester tracked'} />
        <StatCard label="Committed" value={usd(stats.committed)} icon={CheckCircle2} tint="bg-violet-50 text-violet-600"
          note={`${usd(stats.awaiting)} awaiting payment`} />
        <StatCard label="Active requests" value={String(stats.activeRequests)} icon={GitBranch} tint="bg-orange-50 text-orange-600"
          note={`${stats.movedThisWeek} moved forward this week`} />
        <StatCard label="All-time raised" value={usd(stats.allTime)} icon={FileText} tint="bg-blue-50 text-blue-600"
          note={`Across ${stats.sponsorCount} sponsors`} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Card title="Fundraising goal" subtitle={`${stats.semester.name} progress`}
            action={<Link to="/settings" className={linkClass}>Edit goal</Link>}>
            <div className="px-5 pb-5">
              <p className="text-2xl font-semibold">
                {usd(stats.received)} <span className="text-xs font-normal text-slate-500">of {usd(stats.goal)}</span>
              </p>
              <div className="mt-4 flex h-2 overflow-hidden rounded-full bg-slate-200" role="img"
                aria-label={`${usd(stats.received)} received and ${usd(stats.awaiting)} awaiting of a ${usd(stats.goal)} goal`}>
                <div className="bg-green-600 transition-all" style={{ width: `${pct(stats.received)}%` }} />
                <div className="bg-amber-500 transition-all" style={{ width: `${Math.min(pct(stats.awaiting), 100 - pct(stats.received))}%` }} />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-2">
                {[
                  { label: 'Received', value: stats.received, dot: 'bg-green-600' },
                  { label: 'Awaiting', value: stats.awaiting, dot: 'bg-amber-500' },
                  { label: 'Gap to goal', value: stats.gap, dot: 'bg-slate-300' },
                ].map((s) => (
                  <div key={s.label} className="rounded-lg border border-slate-200 p-2.5">
                    <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
                      <span className={`h-1.5 w-1.5 rounded-sm ${s.dot}`} />{s.label}
                    </p>
                    <p className="mt-1 text-xs font-semibold">{usd(s.value)}</p>
                  </div>
                ))}
              </div>
              <div className={`mt-4 flex items-center gap-3 rounded-lg p-3 ${stats.onTrack ? 'bg-green-50' : 'bg-amber-50'}`}>
                <span className={`flex h-8 w-8 items-center justify-center rounded-lg bg-white ${stats.onTrack ? 'text-green-700' : 'text-amber-700'}`}>
                  {stats.onTrack ? <Target size={16} /> : <AlertTriangle size={16} />}
                </span>
                <div>
                  <p className="text-xs font-semibold">
                    {stats.gap === 0 ? 'Goal reached' : stats.onTrack ? "You're on track" : 'Behind pace'}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {stats.gap === 0
                      ? 'Received and committed money covers the goal.'
                      : stats.projectedOn
                        ? `At this pace, you'll reach your goal by ${fmtDate(stats.projectedOn, { month: 'long', day: 'numeric' })}.`
                        : 'Move a request forward to start building pace.'}
                  </p>
                </div>
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-3">
          <Card title="My follow-ups" subtitle="Stay ahead of your relationships"
            action={<Link to="/follow-ups" className={linkClass}>View all <ArrowRight size={12} /></Link>}>
            {myTasks.length === 0 ? (
              <p className="border-t border-slate-100 px-5 py-8 text-center text-xs text-slate-500">You're all caught up.</p>
            ) : (
              <ul className="border-t border-slate-100">
                {myTasks.map((f) => {
                  const due = dueInfo(f.dueOn, f.done)
                  return (
                    <li key={f.id} className="flex items-center gap-3 border-b border-slate-100 px-5 py-3.5 last:border-0">
                      <input type="checkbox" checked={f.done} onChange={() => toggleFollowUp(f.id)}
                        aria-label={`Mark “${f.task}” done`} className="h-4 w-4 rounded border-slate-300 accent-green-700" />
                      <Avatar name={companyName(f.companyId)} />
                      <Link to={`/companies/${f.companyId}`} className={`min-w-0 flex-1 ${f.done ? 'opacity-50 line-through' : ''}`}>
                        <p className="text-xs font-semibold hover:underline">{companyName(f.companyId)}</p>
                        <p className="truncate text-xs text-slate-500">{f.task}</p>
                      </Link>
                      <span className={`flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[11px] ${dueStyle[due.tone]}`}>
                        <Clock size={11} /> {due.label}
                      </span>
                      <button aria-label={`Edit “${f.task}”`} onClick={() => setEditingId(f.id)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><Pencil size={13} /></button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Card title="Pipeline overview" subtitle={`${stats.activeRequests} requests · ${usd(stats.potential)} potential`}
            action={<Link to="/pipeline" className={linkClass}>Open pipeline <ArrowRight size={12} /></Link>}>
            <ul className="space-y-4 px-5 pb-6 pt-3">
              {stats.pipeline.map((s) => (
                <li key={s.id} className="flex items-center gap-3 text-xs">
                  <span className="flex w-24 items-center gap-2 text-slate-700">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />{s.label}
                  </span>
                  <span className="w-3 text-slate-400">{s.count}</span>
                  <span className="h-1.5 flex-1 rounded-full bg-slate-100">
                    <span className="block h-full rounded-full transition-all" style={{ width: `${(s.count / maxCount) * 100}%`, background: s.color }} />
                  </span>
                  <span className="w-16 text-right font-medium">{usd(s.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card title="Renewal candidates" subtitle="Past sponsors not yet contacted"
            action={<span className="rounded-md bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">{stats.renewals.length}</span>}>
            <ul className="border-t border-slate-100">
              {stats.renewals.slice(0, 3).map(({ company, lastGift }) => (
                <li key={company.id} className="flex items-center gap-3 border-b border-slate-100 px-5 py-3">
                  <Avatar name={company.name} dark />
                  <Link to={`/companies/${company.id}`} className="flex-1">
                    <p className="text-xs font-semibold hover:underline">{company.name}</p>
                    <p className="text-[11px] text-slate-500">Gave {usd(lastGift.amount)} · {lastGift.semesterName}</p>
                  </Link>
                  <button aria-label={`Draft a renewal email to ${company.name}`} onClick={() => openDraft(company.id, 'renewal')}
                    className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50">
                    <Mail size={14} />
                  </button>
                </li>
              ))}
            </ul>
            <Link to="/companies?filter=renewal" className={`${linkClass} justify-center rounded-b-xl bg-slate-50 py-3`}>
              See all renewal candidates <ArrowRight size={12} />
            </Link>
          </Card>
        </div>
      </div>
      {editing && <EditFollowUpModal followUp={editing} onClose={() => setEditingId(null)} />}
    </div>
  )
}
