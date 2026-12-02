import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowRight, ArrowUpRight, Building, ChevronRight, CircleCheckBig, Download, Mail, MoreHorizontal, Plus, Target, TrendingUp, Workflow } from 'lucide-react';
import { useStore } from '../lib/store';
import { money, previousSemester, semesterOf, stageInfo } from '../lib/format';
import { dashboardTotals, memberName, pipelineByStage, receivedInSemester, renewalCandidates, topSponsors } from '../lib/selectors';
import { Card, CardHeader, CompanyAvatar, DuePill, EmptyState, IconTile, PageHeader, Pill, ProgressBar, type Tone } from '../components/ui';
import { CompanyForm } from '../components/forms';
import { AiEmailDraft } from '../components/ai';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function StatCard({ label, value, sub, icon, tone, featured }: { label: string; value: string; sub: ReactNode; icon: ReactNode; tone: Tone; featured?: boolean }) {
  return (
    <div
      className={`relative min-w-0 overflow-hidden rounded-xl border p-5 shadow-card ${
        featured ? 'border-brand-200 bg-gradient-to-br from-white via-white to-brand-50' : 'border-gray-200/90 bg-white'
      }`}
    >
      {featured && <span className="pointer-events-none absolute -bottom-10 -right-6 h-28 w-28 rounded-full bg-brand-100/70" aria-hidden />}
      <div className="relative flex items-start justify-between gap-3">
        <p className="text-xs text-gray-600">{label}</p>
        <IconTile tone={tone}>{icon}</IconTile>
      </div>
      <p className="relative mt-3 text-2xl font-semibold tracking-tight text-ink-900 tabular-nums">{value}</p>
      <div className="relative mt-1.5 text-xs text-gray-500">{sub}</div>
    </div>
  );
}

/** Projects when the goal will be hit, based on pace so far this semester. */
function goalForecast(received: number, goal: number) {
  const now = new Date();
  const spring = now.getMonth() < 6;
  const start = new Date(now.getFullYear(), spring ? 0 : 6, 1);
  const end = new Date(now.getFullYear(), spring ? 4 : 11, 15);
  if (received >= goal) return { onTrack: true, title: 'Goal reached', text: 'You hit this semester’s goal. Nice work!' };
  const elapsed = Math.max(1, (now.getTime() - start.getTime()) / 86400000);
  const perDay = received / elapsed;
  if (perDay <= 0) return { onTrack: false, title: 'Getting started', text: 'No money received yet this semester.' };
  const hitDate = new Date(now.getTime() + ((goal - received) / perDay) * 86400000);
  const label = hitDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return hitDate <= end
    ? { onTrack: true, title: 'You’re on track', text: `At this pace, you’ll reach your goal by ${label}.` }
    : { onTrack: false, title: 'Behind pace', text: `At this pace, you’d reach your goal around ${label}, after the semester ends.` };
}

const STAGE_BAR: Record<string, string> = {
  prospect: 'bg-slate-500',
  contacted: 'bg-blue-600',
  in_talks: 'bg-amber-600',
  committed: 'bg-violet-600',
  received: 'bg-brand-600',
};

export default function Dashboard() {
  const { data, session, can, actions, companyName } = useStore();
  const [addOpen, setAddOpen] = useState(false);
  const [draftFor, setDraftFor] = useState<string | null>(null);
  const [showAllRenewals, setShowAllRenewals] = useState(false);
  const [goalMenu, setGoalMenu] = useState(false);

  const cur = semesterOf();
  const prev = previousSemester(cur);
  const t = dashboardTotals(data, cur);
  const prevReceived = receivedInSemester(data, prev);
  const change = prevReceived > 0 ? ((t.received - prevReceived) / prevReceived) * 100 : null;
  const pipeline = pipelineByStage(data, cur);
  const pipelineCount = pipeline.reduce((s, p) => s + p.count, 0);
  const pipelineTotal = pipeline.reduce((s, p) => s + p.amount, 0);
  const maxStageAmount = Math.max(1, ...pipeline.map((p) => p.amount));
  const renewals = renewalCandidates(data);
  const top = topSponsors(data, 5);
  const myFollowUps = data.followUps.filter((f) => !f.done && f.assigneeId === session?.userId).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const forecast = t.goal ? goalForecast(t.received, t.goal) : null;
  const gap = Math.max(0, t.goal - t.received - t.awaiting);
  const pct = (n: number) => (t.goal ? Math.min(100, (n / t.goal) * 100) : 0);

  const exportCsv = () =>
    downloadCsv(`evergreen-${cur.replace(' ', '-').toLowerCase()}.csv`, [
      ['Company', 'Purpose', 'Stage', 'Ask', 'Committed', 'Received', 'Owner', 'Semester'],
      ...data.requests
        .filter((r) => r.semester === cur)
        .map((r) => [companyName(r.companyId), r.purpose, stageInfo(r.stage).label, r.askAmount, r.committedAmount ?? '', r.receivedAmount ?? '', memberName(data, r.ownerId), r.semester]),
    ]);

  return (
    <div>
      <PageHeader
        eyebrow={`${cur} semester`}
        title={`${greeting()}, ${data.org?.name}`}
        subtitle="Here’s what’s happening with your sponsorships today."
        action={
          <div className="flex gap-2">
            <button className="btn-secondary" onClick={exportCsv}>
              <Download size={16} /> Export
            </button>
            {can.edit && (
              <button className="btn-primary" onClick={() => setAddOpen(true)}>
                <Plus size={16} /> Add company
              </button>
            )}
          </div>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          featured
          label="Received this semester"
          value={money(t.received)}
          icon={<TrendingUp size={16} />}
          tone="green"
          sub={
            change == null ? (
              'First semester tracked'
            ) : (
              <span className="flex items-center gap-1">
                <span className={`flex items-center gap-0.5 font-semibold ${change >= 0 ? 'text-brand-700' : 'text-red-600'}`}>
                  {change >= 0 ? <ArrowUpRight size={13} aria-hidden /> : <ArrowDownRight size={13} aria-hidden />}
                  {Math.abs(change).toFixed(1)}%
                </span>
                from {prev}
              </span>
            )
          }
        />
        <StatCard label="Committed" value={money(t.committed)} icon={<CircleCheckBig size={16} />} tone="violet" sub={`${money(t.awaiting)} awaiting payment`} />
        <StatCard
          label="Active requests"
          value={String(t.activeRequests)}
          icon={<Workflow size={16} />}
          tone="amber"
          sub={
            <span>
              <span className="font-semibold text-brand-700">{t.movedThisWeek}</span> moved forward this week
            </span>
          }
        />
        <StatCard label="All-time raised" value={money(t.allTime)} icon={<Building size={16} />} tone="blue" sub={`Across ${t.sponsorCount} sponsor${t.sponsorCount === 1 ? '' : 's'}`} />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Fundraising goal */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-[15px] font-medium">Fundraising goal</h2>
              <p className="mt-0.5 text-xs text-gray-500">{cur} progress</p>
            </div>
            {can.admin && (
              <div className="relative">
                <button onClick={() => setGoalMenu((o) => !o)} className="rounded-lg p-1 text-gray-500 hover:bg-gray-100" aria-label="Goal options" aria-expanded={goalMenu}>
                  <MoreHorizontal size={18} />
                </button>
                {goalMenu && (
                  <div className="absolute right-0 z-20 mt-1 w-40 overflow-hidden rounded-lg border border-gray-200 bg-white shadow-pop">
                    <Link to="/settings" className="block px-3 py-2 text-sm hover:bg-gray-50">
                      Edit goal
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
          {t.goal ? (
            <>
              <p className="mt-5 text-[26px] font-semibold tracking-tight tabular-nums">
                {money(t.received)} <span className="text-xs font-normal text-gray-500">of {money(t.goal)}</span>
              </p>
              <div
                className="mt-4 flex h-2.5 w-full overflow-hidden rounded-full bg-gray-200"
                role="progressbar"
                aria-label="Progress to semester goal"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(pct(t.received + t.awaiting))}
              >
                <div className="h-full bg-brand-600" style={{ width: `${pct(t.received)}%` }} />
                <div className="h-full bg-amber-500" style={{ width: `${Math.min(100 - pct(t.received), pct(t.awaiting))}%` }} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { label: 'Received', value: t.received, dot: 'bg-brand-600' },
                  { label: 'Awaiting', value: t.awaiting, dot: 'bg-amber-500' },
                  { label: 'Gap to goal', value: gap, dot: 'bg-gray-300' },
                ].map((x) => (
                  <div key={x.label} className="min-w-0 rounded-lg border border-gray-200 px-3 py-2">
                    <p className="flex items-center gap-1.5 text-xs text-gray-500">
                      <span className={`h-2 w-2 rounded-sm ${x.dot}`} aria-hidden /> {x.label}
                    </p>
                    <p className="mt-1 text-sm font-semibold tabular-nums">{money(x.value)}</p>
                  </div>
                ))}
              </div>
              {forecast && (
                <div className={`mt-4 flex items-center gap-3 rounded-lg px-3 py-3 ${forecast.onTrack ? 'bg-brand-50/70' : 'bg-amber-50'}`}>
                  <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white ring-1 ${forecast.onTrack ? 'text-brand-700 ring-brand-200' : 'text-amber-700 ring-amber-200'}`}>
                    <Target size={16} aria-hidden />
                  </span>
                  <div>
                    <p className="text-sm font-medium">{forecast.title}</p>
                    <p className="text-xs text-gray-600">{forecast.text}</p>
                  </div>
                </div>
              )}
            </>
          ) : (
            <EmptyState
              icon={<Target size={20} />}
              title="No goal set for this semester"
              body="Set a fundraising goal to track progress."
              action={
                can.admin && (
                  <Link to="/settings" className="btn-secondary">
                    Set a goal
                  </Link>
                )
              }
            />
          )}
        </Card>

        {/* My follow-ups */}
        <Card className="lg:col-span-3">
          <CardHeader
            title="My follow-ups"
            subtitle="Stay ahead of your relationships"
            action={
              <Link to="/follow-ups" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">
                View all <ArrowRight size={14} aria-hidden />
              </Link>
            }
          />
          {myFollowUps.length === 0 ? (
            <EmptyState icon={<CircleCheckBig size={20} />} title="Nothing due" body="You're all caught up." />
          ) : (
            <ul className="mt-4 divide-y divide-gray-100 border-t border-gray-100">
              {myFollowUps.slice(0, 4).map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-5 py-3.5">
                  <input
                    type="checkbox"
                    className="h-4 w-4 shrink-0 rounded accent-brand-600"
                    checked={f.done}
                    disabled={!can.edit}
                    onChange={() => actions.toggleFollowUp(f.id)}
                    aria-label={`Mark "${f.title}" done`}
                  />
                  <CompanyAvatar name={companyName(f.companyId)} />
                  <Link to={`/companies/${f.companyId}`} className="min-w-0 flex-1">
                    <p className="truncate text-[13px] font-semibold hover:underline">{companyName(f.companyId)}</p>
                    <p className="truncate text-xs text-gray-500">{f.title}</p>
                  </Link>
                  <DuePill iso={f.dueDate} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-5">
        {/* Pipeline overview */}
        <Card className="lg:col-span-3">
          <CardHeader
            title="Pipeline overview"
            subtitle={`${pipelineCount} requests · ${money(pipelineTotal)} potential`}
            action={
              <Link to="/pipeline" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800">
                Open pipeline <ArrowRight size={14} aria-hidden />
              </Link>
            }
          />
          <div className="space-y-6 px-5 pb-6 pt-7">
            {pipeline.map((p) => {
              const s = stageInfo(p.stage);
              return (
                <div key={p.stage} className="grid grid-cols-[96px_20px_1fr_72px] items-center gap-3 text-xs sm:grid-cols-[110px_24px_1fr_80px]">
                  <span className="flex items-center gap-2 text-gray-700">
                    <span className={`h-1.5 w-1.5 rounded-full ${STAGE_BAR[p.stage]}`} aria-hidden />
                    {s.label}
                  </span>
                  <span className="text-gray-500">{p.count}</span>
                  <ProgressBar value={p.amount} max={maxStageAmount} color={STAGE_BAR[p.stage]} className="h-1.5" />
                  <span className="text-right font-semibold tabular-nums">{money(p.amount)}</span>
                </div>
              );
            })}
          </div>
        </Card>

        {/* Renewal candidates */}
        <Card className="lg:col-span-2">
          <CardHeader title="Renewal candidates" subtitle="Past sponsors not yet contacted" action={<Pill tone="green">{renewals.length}</Pill>} />
          {renewals.length === 0 ? (
            <EmptyState title="No renewals waiting" body="Every past sponsor has been contacted this semester." />
          ) : (
            <>
              <ul className="mt-3 divide-y divide-gray-100">
                {(showAllRenewals ? renewals : renewals.slice(0, 3)).map(({ company, lastAmount, lastSemester }) => (
                  <li key={company.id} className="flex items-center gap-3 px-5 py-3">
                    <Link to={`/companies/${company.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                      <CompanyAvatar name={company.name} />
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-semibold hover:underline">{company.name}</p>
                        <p className="text-xs text-gray-500">
                          Gave {money(lastAmount)} · {lastSemester}
                        </p>
                      </div>
                    </Link>
                    {can.edit && (
                      <button
                        className="rounded-lg border border-gray-200 p-1.5 text-gray-600 hover:bg-gray-50"
                        onClick={() => setDraftFor(company.id)}
                        aria-label={`Draft renewal email to ${company.name}`}
                        title="Draft renewal email"
                      >
                        <Mail size={16} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
              {renewals.length > 3 && (
                <button
                  onClick={() => setShowAllRenewals((s) => !s)}
                  className="flex w-full items-center justify-center gap-1 border-t border-gray-100 bg-gray-50/60 py-3 text-xs font-semibold text-brand-700 hover:bg-gray-50"
                >
                  {showAllRenewals ? 'Show fewer' : 'See all renewal candidates'} <ChevronRight size={14} aria-hidden />
                </button>
              )}
            </>
          )}
        </Card>
      </div>

      {/* Top sponsors */}
      <Card className="mt-4">
        <CardHeader title="Top sponsors" subtitle="All-time total received" />
        {top.length === 0 ? (
          <EmptyState title="No sponsors yet" body="Money marked as received will show up here." />
        ) : (
          <ul className="space-y-4 p-5">
            {top.map(({ company, total }) => (
              <li key={company.id}>
                <Link to={`/companies/${company.id}`} className="grid grid-cols-[32px_120px_1fr_72px] items-center gap-3 text-sm sm:grid-cols-[32px_180px_1fr_90px]">
                  <CompanyAvatar name={company.name} size="sm" />
                  <span className="truncate font-medium">{company.name}</span>
                  <ProgressBar value={total} max={top[0].total} className="h-1.5" />
                  <span className="text-right font-semibold tabular-nums">{money(total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <CompanyForm open={addOpen} onClose={() => setAddOpen(false)} />
      {draftFor && <AiEmailDraft open onClose={() => setDraftFor(null)} companyId={draftFor} initialKind="renewal" />}
    </div>
  );
}
