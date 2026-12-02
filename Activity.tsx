import { useState } from 'react';
import { History, Plus, Sparkles } from 'lucide-react';
import { useStore } from '../lib/store';
import { timeAgo } from '../lib/format';
import { memberName } from '../lib/selectors';
import { Card, EmptyState, PageHeader, PersonAvatar } from '../components/ui';
import { InteractionForm } from '../components/forms';
import { AiNotesImport } from '../components/ai';

const PAGE = 25;

export default function Activity() {
  const { data, can } = useStore();
  const [logOpen, setLogOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [member, setMember] = useState('all');
  const [limit, setLimit] = useState(PAGE);

  const entries = data.activity.filter((a) => member === 'all' || a.actorId === member).sort((a, b) => b.at.localeCompare(a.at));

  return (
    <div>
      <PageHeader
        title="Activity"
        subtitle="A permanent record of your organization's sponsorship work."
        action={
          can.edit && (
            <div className="flex gap-2">
              <button className="btn-secondary" onClick={() => setNotesOpen(true)}>
                <Sparkles size={16} /> Auto-log notes
              </button>
              <button className="btn-primary" onClick={() => setLogOpen(true)}>
                <Plus size={16} /> Log interaction
              </button>
            </div>
          )
        }
      />
      <div className="mb-4">
        <select className="input w-auto" value={member} onChange={(e) => setMember(e.target.value)} aria-label="Filter by member">
          <option value="all">Everyone</option>
          {data.members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.name}
            </option>
          ))}
        </select>
      </div>
      <Card>
        {entries.length === 0 ? (
          <EmptyState icon={<History size={20} />} title="No activity yet" body="Changes your officers make will show up here." />
        ) : (
          <ul className="divide-y divide-gray-100">
            {entries.slice(0, limit).map((a) => {
              const name = memberName(data, a.actorId);
              return (
                <li key={a.id} className="flex items-start gap-3 px-5 py-4">
                  <PersonAvatar name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      <span className="font-semibold">{name.split(' ')[0]}</span> {a.text}
                    </p>
                    <p className="mt-0.5 text-xs text-gray-500">
                      {a.detail} · {timeAgo(a.at)}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {entries.length > limit && (
          <button onClick={() => setLimit((l) => l + PAGE)} className="w-full border-t border-gray-100 py-3.5 text-sm font-semibold text-brand-700 hover:bg-gray-50">
            Load more
          </button>
        )}
      </Card>
      <InteractionForm open={logOpen} onClose={() => setLogOpen(false)} />
      <AiNotesImport open={notesOpen} onClose={() => setNotesOpen(false)} />
    </div>
  );
}
