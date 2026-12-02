import { useState, type FormEvent } from 'react';
import { Copy, Trash2, UserPlus, Users } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Role } from '../lib/types';
import { money, semesterOf } from '../lib/format';
import { Card, CardHeader, ConfirmDialog, EmptyState, PageHeader, PersonAvatar, Pill } from '../components/ui';

export const ROLES: { id: Role; label: string; desc: string }[] = [
  { id: 'admin', label: 'Admin', desc: 'Full control, manages members and handoff' },
  { id: 'editor', label: 'Editor', desc: 'Can add and edit records' },
  { id: 'viewer', label: 'Viewer', desc: 'Read-only (e.g. the president checking totals)' },
];

export default function Members() {
  const { data, session, can, actions } = useStore();
  const cur = semesterOf();
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<Role>('editor');
  const [inviteTitle, setInviteTitle] = useState('');
  const [inviteError, setInviteError] = useState('');
  const [removeId, setRemoveId] = useState<string | null>(null);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const inviteLink = `${window.location.origin}/join?code=${data.org?.inviteCode}`;
  const removing = data.members.find((m) => m.userId === removeId);

  const invite = (e: FormEvent) => {
    e.preventDefault();
    setInviteError('');
    const email = inviteEmail.trim();
    if (data.members.some((m) => m.email.toLowerCase() === email.toLowerCase())) {
      setInviteError('That person is already a member or has been invited.');
      return;
    }
    actions.inviteMember(email, inviteRole, inviteTitle.trim() || undefined);
    setInviteEmail('');
    setInviteTitle('');
  };

  const copy = async (what: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(what === 'code' ? data.org?.inviteCode ?? '' : inviteLink);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  const stats = (userId: string) => {
    const reqs = data.requests.filter((r) => r.ownerId === userId && r.semester === cur);
    return {
      requests: reqs.length,
      raised: reqs.filter((r) => r.stage === 'received').reduce((s, r) => s + (r.receivedAmount ?? 0), 0),
      openFollowUps: data.followUps.filter((f) => f.assigneeId === userId && !f.done).length,
    };
  };

  return (
    <div className="space-y-4">
      <PageHeader title="Members" subtitle={`Who's on ${data.org?.name}'s sponsorship team, their role, and what they own in ${cur}.`} />

      {can.admin && (
        <Card>
          <CardHeader title="Invite an officer" subtitle="They'll join with the role you pick. You can change it later." />
          <form onSubmit={invite} className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-[1fr_180px_140px_auto]">
            <label className="block">
              <span className="sr-only">Email</span>
              <input className="input" type="email" required placeholder="officer@utdallas.edu" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
            </label>
            <label className="block">
              <span className="sr-only">Officer title</span>
              <input className="input" placeholder="Title (optional)" value={inviteTitle} onChange={(e) => setInviteTitle(e.target.value)} />
            </label>
            <label className="block">
              <span className="sr-only">Role</span>
              <select className="input" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as Role)}>
                {ROLES.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn-primary">
              <UserPlus size={16} /> Invite
            </button>
          </form>
          {inviteError && <p className="-mt-2 px-5 pb-3 text-sm text-red-600">{inviteError}</p>}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-gray-100 bg-gray-50/60 px-5 py-3 text-sm text-gray-600">
            <span>
              Or share invite code <b className="font-mono text-ink-900">{data.org?.inviteCode}</b>
            </span>
            <button className="inline-flex items-center gap-1 font-semibold text-brand-700" onClick={() => copy('code')}>
              <Copy size={14} /> {copied === 'code' ? 'Copied!' : 'Copy code'}
            </button>
            <button className="inline-flex items-center gap-1 font-semibold text-brand-700" onClick={() => copy('link')}>
              <Copy size={14} /> {copied === 'link' ? 'Copied!' : 'Copy invite link'}
            </button>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader title="Team" subtitle="Admin: full control · Editor: add and edit · Viewer: read-only" />
        {data.members.length === 0 ? (
          <EmptyState icon={<Users size={20} />} title="No members yet" />
        ) : (
          <>
            {/* Desktop table */}
            <div className="mt-3 hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead className="border-y border-gray-100 bg-gray-50/60">
                  <tr>
                    <th className="th">Member</th>
                    <th className="th">Title</th>
                    <th className="th">Role</th>
                    <th className="th text-right">Requests</th>
                    <th className="th text-right">Raised</th>
                    <th className="th text-right">Open tasks</th>
                    <th className="th">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.members.map((m) => {
                    const isMe = m.userId === session?.userId;
                    const s = stats(m.userId);
                    return (
                      <tr key={m.userId}>
                        <td className="td">
                          <div className="flex items-center gap-3">
                            <PersonAvatar name={m.name} />
                            <div className="min-w-0">
                              <p className="font-semibold">
                                {m.name} {isMe && <span className="font-normal text-gray-500">(you)</span>}
                              </p>
                              <p className="truncate text-xs text-gray-500">{m.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="td">
                          {can.admin ? (
                            <input
                              className="w-40 rounded-lg border border-transparent bg-transparent px-2 py-1 text-sm hover:border-gray-200 focus:border-brand-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                              defaultValue={m.title ?? ''}
                              placeholder="Add title"
                              aria-label={`Title for ${m.name}`}
                              onBlur={(e) => e.target.value !== (m.title ?? '') && actions.updateMember(m.userId, { title: e.target.value || undefined, term: cur })}
                            />
                          ) : (
                            <span className="text-sm text-gray-600">{m.title ?? '—'}</span>
                          )}
                          {m.term && <p className="px-2 text-xs text-gray-500">{m.term}</p>}
                        </td>
                        <td className="td">
                          <div className="flex items-center gap-2">
                            {can.admin && !isMe ? (
                              <select
                                className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-sm"
                                value={m.role}
                                onChange={(e) => actions.updateMember(m.userId, { role: e.target.value as Role })}
                                aria-label={`Role for ${m.name}`}
                              >
                                {ROLES.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.label}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <Pill tone={m.role === 'admin' ? 'green' : m.role === 'editor' ? 'blue' : 'gray'}>
                                <span className="capitalize">{m.role}</span>
                              </Pill>
                            )}
                            {m.status === 'invited' && <Pill tone="amber">Invited</Pill>}
                          </div>
                        </td>
                        <td className="td text-right tabular-nums">{s.requests}</td>
                        <td className="td text-right tabular-nums">{money(s.raised)}</td>
                        <td className="td text-right tabular-nums">{s.openFollowUps}</td>
                        <td className="td text-right">
                          {can.admin && !isMe && (
                            <button onClick={() => setRemoveId(m.userId)} className="rounded-lg p-1.5 text-gray-500 hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${m.name}`}>
                              <Trash2 size={16} />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile list */}
            <ul className="mt-3 divide-y divide-gray-100 border-t border-gray-100 md:hidden">
              {data.members.map((m) => {
                const s = stats(m.userId);
                return (
                  <li key={m.userId} className="flex items-center gap-3 px-4 py-3.5">
                    <PersonAvatar name={m.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">
                        {m.name} {m.userId === session?.userId && <span className="font-normal text-gray-500">(you)</span>}
                      </p>
                      <p className="truncate text-xs text-gray-500">
                        {m.title ?? m.email} · {s.requests} requests · {money(s.raised)}
                      </p>
                    </div>
                    {m.status === 'invited' ? <Pill tone="amber">Invited</Pill> : <Pill tone={m.role === 'admin' ? 'green' : 'gray'}>{m.role}</Pill>}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={!!removeId}
        onClose={() => setRemoveId(null)}
        title="Remove member?"
        body={`${removing?.name} will lose access. Records they created stay in the org's history.`}
        confirmLabel="Remove"
        danger
        onConfirm={() => removeId && actions.removeMember(removeId)}
      />
    </div>
  );
}
