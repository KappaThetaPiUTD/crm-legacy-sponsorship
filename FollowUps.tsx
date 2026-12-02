import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, CircleCheck, Plus } from 'lucide-react';
import { useStore } from '../lib/store';
import type { FollowUp } from '../lib/types';
import { daysUntil, dueLabel, relativeDay } from '../lib/format';
import { memberName } from '../lib/selectors';
import { Card, CompanyAvatar, EmptyState, PageHeader, Tabs } from '../components/ui';
import { FollowUpForm } from '../components/forms';

type Tab = 'mine' | 'all' | 'done';

function group(items: FollowUp[]) {
  const groups: { label: string; items: FollowUp[] }[] = [
    { label: 'Overdue', items: [] },
    { label: 'Today', items: [] },
    { label: 'This week', items: [] },
    { label: 'Later', items: [] },
  ];
  for (const f of items) {
    const n = daysUntil(f.dueDate);
    groups[n < 0 ? 0 : n === 0 ? 1 : n <= 7 ? 2 : 3].items.push(f);
  }
  return groups.filter((g) => g.items.length);
}

export default function FollowUps() {
  const { data, session, can, actions, companyName } = useStore();
  const [tab, setTab] = useState<Tab>('mine');
  const [editing, setEditing] = useState<FollowUp | 'new' | null>(null);

  const open = data.followUps.filter((f) => !f.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const mine = open.filter((f) => f.assigneeId === session?.userId);
  const done = data.followUps.filter((f) => f.done).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const list = tab === 'mine' ? mine : tab === 'all' ? open : done;

  const Row = ({ f }: { f: FollowUp }) => {
    const d = dueLabel(f.dueDate);
    return (
      <li className="flex items-start gap-3 px-5 py-4">
        <input
          type="checkbox"
          className="mt-2.5 h-4 w-4 shrink-0 accent-brand-600"
          checked={f.done}
          disabled={!can.edit}
          onChange={() => actions.toggleFollowUp(f.id)}
          aria-label={`Mark "${f.title}" ${f.done ? 'not done' : 'done'}`}
        />
        <Link to={`/companies/${f.companyId}`} aria-label={companyName(f.companyId)}>
          <CompanyAvatar name={companyName(f.companyId)} size="sm" />
        </Link>
        <button className="min-w-0 flex-1 text-left" onClick={() => can.edit && setEditing(f)} disabled={!can.edit}>
          <p className={`font-semibold ${f.done ? 'text-gray-500 line-through' : ''}`}>{f.title}</p>
          <p className="text-sm text-gray-500">
            {companyName(f.companyId)} · Assigned to {memberName(data, f.assigneeId)}
          </p>
          <span
            className={`mt-2 inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${
              f.done ? 'border-gray-200 text-gray-500' : d.tone === 'red' ? 'border-red-200 bg-red-50 text-red-700' : d.tone === 'amber' ? 'border-amber-200 bg-amber-50 text-amber-700' : 'border-gray-200 text-gray-600'
            }`}
          >
            <CalendarDays size={12} />
            {f.done ? `Completed ${relativeDay(f.completedAt)}` : d.text}
          </span>
        </button>
      </li>
    );
  };

  return (
    <div>
      <PageHeader
        title="Follow-ups"
        subtitle="Keep every sponsor conversation moving."
        action={
          can.edit && (
            <button className="btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> New follow-up
            </button>
          )
        }
      />
      <Card>
        <Tabs<Tab>
          value={tab}
          onChange={setTab}
          tabs={[
            { id: 'mine', label: 'My tasks', count: mine.length },
            { id: 'all', label: 'All tasks', count: open.length },
            { id: 'done', label: 'Completed' },
          ]}
        />
        {list.length === 0 ? (
          <EmptyState icon={<CircleCheck size={20} />} title={tab === 'done' ? 'Nothing completed yet' : 'All caught up'} body={tab === 'done' ? undefined : 'No open follow-ups here.'} />
        ) : tab === 'done' ? (
          <ul className="divide-y divide-gray-100">
            {list.map((f) => (
              <Row key={f.id} f={f} />
            ))}
          </ul>
        ) : (
          group(list).map((g) => (
            <div key={g.label}>
              <p className={`bg-gray-50 px-5 py-2 text-xs font-semibold uppercase tracking-wider ${g.label === 'Overdue' ? 'text-red-600' : 'text-gray-500'}`}>
                {g.label} · {g.items.length}
              </p>
              <ul className="divide-y divide-gray-100">
                {g.items.map((f) => (
                  <Row key={f.id} f={f} />
                ))}
              </ul>
            </div>
          ))
        )}
      </Card>
      <FollowUpForm open={editing !== null} onClose={() => setEditing(null)} followUp={editing === 'new' || !editing ? undefined : editing} />
    </div>
  );
}
