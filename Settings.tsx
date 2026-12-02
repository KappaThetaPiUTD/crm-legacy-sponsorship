import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Crown, FileText, Printer, RotateCcw, Sparkles } from 'lucide-react';
import { useStore, type Store } from '../lib/store';
import type { Role } from '../lib/types';
import { dueLabel, money, previousSemester, semesterOf, shortDate, stageInfo } from '../lib/format';
import { lastContact, memberName, totalGiven } from '../lib/selectors';
import { Card, CardHeader, ConfirmDialog, Field, Modal, PageHeader } from '../components/ui';
import { ROLES } from './Members';

// TODO(backend): replace with `api.handoffSummary(orgId)` (LLM summary). This builds a structured draft locally.
function buildHandoff(store: Store): string {
  const { data, companyName } = store;
  const cur = semesterOf();
  const prev = previousSemester(cur);
  const open = data.requests.filter((r) => ['prospect', 'contacted', 'in_talks', 'committed'].includes(r.stage));
  const upcoming = data.followUps.filter((f) => !f.done).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 8);
  const sponsorIds = [...new Set(data.requests.filter((r) => r.stage === 'received').map((r) => r.companyId))];
  const key = sponsorIds.map((id) => ({ id, total: totalGiven(data, id) })).sort((a, b) => b.total - a.total).slice(0, 8);
  const recentSponsors = data.requests.filter((r) => r.stage === 'received' && (r.semester === cur || r.semester === prev));

  const lines: string[] = [];
  lines.push(`${data.org?.name} — Sponsorship Handoff`);
  lines.push(`Prepared ${shortDate(new Date().toISOString())} by ${store.session?.name}`);
  lines.push('');
  lines.push('OPEN REQUESTS');
  if (open.length === 0) lines.push('• None');
  for (const r of open) lines.push(`• ${companyName(r.companyId)}: ${r.purpose}, ${money(r.committedAmount ?? r.askAmount)} (${stageInfo(r.stage).label}). Owner: ${memberName(data, r.ownerId)}`);
  lines.push('');
  lines.push('KEY RELATIONSHIPS');
  for (const k of key) {
    const c = data.contacts.find((p) => p.companyId === k.id && p.primary && p.active);
    const last = data.requests.filter((r) => r.companyId === k.id && r.stage === 'received').sort((a, b) => (b.receivedDate ?? '').localeCompare(a.receivedDate ?? ''))[0];
    const lc = lastContact(data, k.id);
    lines.push(
      `• ${companyName(k.id)}: ${money(k.total)} all-time. Last gave ${money(last?.receivedAmount)} in ${last?.semester} for ${last?.purpose.toLowerCase()}.` +
        (c ? ` Contact: ${c.name}${c.title ? ` (${c.title})` : ''}${c.notes ? `; ${c.notes.replace(/\.$/, '').toLowerCase()}` : ''}.` : '') +
        (lc ? ` Last contacted ${shortDate(lc)}.` : ''),
    );
  }
  lines.push('');
  lines.push('UPCOMING FOLLOW-UPS');
  if (upcoming.length === 0) lines.push('• None');
  for (const f of upcoming) lines.push(`• ${dueLabel(f.dueDate).text}: ${f.title} (${companyName(f.companyId)}, ${memberName(data, f.assigneeId)})`);
  lines.push('');
  lines.push(`SPONSORS FROM ${prev.toUpperCase()} & ${cur.toUpperCase()}`);
  for (const r of recentSponsors) lines.push(`• ${companyName(r.companyId)}: ${money(r.receivedAmount)} (${r.semester}, ${r.purpose})`);
  return lines.join('\n');
}

function HandoffModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStore();
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const generate = () => {
    setLoading(true);
    setCopied(false);
    setTimeout(() => {
      setText(buildHandoff(store));
      setLoading(false);
    }, 600);
  };

  const print = () => {
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(`<pre style="font-family: system-ui, sans-serif; white-space: pre-wrap; font-size: 14px; line-height: 1.6; padding: 32px;">${text.replace(/</g, '&lt;')}</pre>`);
    w.document.close();
    w.print();
  };

  return (
    <Modal open={open} onClose={onClose} title="Handoff summary" wide>
      {!text && !loading ? (
        <div className="py-6 text-center">
          <p className="mx-auto max-w-md text-sm text-gray-600">Generate a one-page brief for the incoming officer: open requests, key relationships, upcoming follow-ups, and recent sponsors.</p>
          <button className="btn-green mt-5" onClick={generate}>
            <Sparkles size={16} /> Generate summary
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-3 py-4">
          {[60, 100, 90, 95, 70, 85].map((w, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-gray-100" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-700">
            <Sparkles size={14} /> AI draft. Edit anything before sharing.
          </div>
          <textarea className="input min-h-[420px] font-mono text-[13px] leading-relaxed" value={text} onChange={(e) => setText(e.target.value)} />
          <div className="mt-5 flex flex-wrap justify-end gap-3">
            <button className="btn-secondary" onClick={generate}>
              Regenerate
            </button>
            <button
              className="btn-secondary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  setCopied(true);
                } catch {
                  /* blocked */
                }
              }}
            >
              <Copy size={16} /> {copied ? 'Copied!' : 'Copy'}
            </button>
            <button className="btn-primary" onClick={print}>
              <Printer size={16} /> Print / PDF
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

export default function Settings() {
  const store = useStore();
  const { data, session, membership, can, actions } = store;
  const cur = semesterOf();
  const [orgName, setOrgName] = useState(data.org?.name ?? '');
  const [goal, setGoal] = useState(String(data.org?.goals[cur] ?? ''));
  const [saved, setSaved] = useState(false);
  const [transferTo, setTransferTo] = useState('');
  const [confirmTransfer, setConfirmTransfer] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);

  const saveOrg = (e: FormEvent) => {
    e.preventDefault();
    actions.updateOrg({ name: orgName.trim() || data.org?.name, goal: goal ? { semester: cur, amount: Number(goal) } : undefined });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const others = data.members.filter((m) => m.userId !== session?.userId && m.status === 'active');

  return (
    <div className="space-y-4">
      <PageHeader title="Settings" subtitle={`${data.org?.name} · You're ${membership?.role === 'admin' ? 'an' : 'a'} ${membership?.role}${membership?.title ? ` (${membership.title})` : ''}`} />

      {/* Organization */}
      <Card>
        <CardHeader title="Organization" subtitle="Only admins can change these." />
        <form onSubmit={saveOrg} className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
          <Field label="Organization name">
            <input className="input" value={orgName} onChange={(e) => setOrgName(e.target.value)} disabled={!can.admin} />
          </Field>
          <Field label={`${cur} fundraising goal ($)`}>
            <input className="input" type="number" min="0" value={goal} onChange={(e) => setGoal(e.target.value)} disabled={!can.admin} placeholder="20000" />
          </Field>
          {can.admin && (
            <div className="sm:col-span-2">
              <button className="btn-primary">{saved ? 'Saved ✓' : 'Save changes'}</button>
            </div>
          )}
        </form>
      </Card>

      {/* Members live on their own page now */}
      <Card>
        <CardHeader
          title="Members"
          subtitle={`${data.members.length} people · invite officers, change roles and titles`}
          action={
            <Link to="/members" className="btn-secondary">
              Manage members
            </Link>
          }
        />
        <div className="h-5" />
      </Card>

      {/* Handoff */}
      <Card>
        <CardHeader title="Leadership handoff" subtitle="When officers change, pass everything on so nothing is lost." />
        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 font-semibold">
              <FileText size={18} className="text-brand-700" /> Handoff summary
            </div>
            <p className="mt-1 text-sm text-gray-500">A one-page brief of open requests, key relationships, follow-ups, and recent sponsors.</p>
            <button className="btn-green mt-4" onClick={() => setHandoffOpen(true)}>
              <Sparkles size={16} /> Generate summary
            </button>
          </div>
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="flex items-center gap-2 font-semibold">
              <Crown size={18} className="text-amber-500" /> Transfer admin
            </div>
            <p className="mt-1 text-sm text-gray-500">The incoming officer becomes Admin and inherits everything. You'll become an Editor.</p>
            {can.admin ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <select className="input w-auto flex-1" value={transferTo} onChange={(e) => setTransferTo(e.target.value)} aria-label="Transfer to">
                  <option value="">Choose incoming officer…</option>
                  {others.map((m) => (
                    <option key={m.userId} value={m.userId}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button className="btn-primary" disabled={!transferTo} onClick={() => setConfirmTransfer(true)}>
                  Transfer
                </button>
              </div>
            ) : (
              <p className="mt-4 text-sm text-gray-500">Only admins can transfer ownership.</p>
            )}
          </div>
        </div>
      </Card>

      {/* Dev tools */}
      <Card>
        <CardHeader title="Developer tools" subtitle="For testing while the backend isn't connected. Remove before launch." />
        <div className="flex flex-wrap items-end gap-4 p-5">
          <Field label="Preview the app as">
            <select className="input w-auto" value={session?.roleOverride ?? ''} onChange={(e) => actions.setRoleOverride((e.target.value || undefined) as Role | undefined)}>
              <option value="">My real role ({membership?.role})</option>
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </Field>
          <button
            className="btn-secondary"
            onClick={() => {
              if (confirm('Reset all data to the demo org? Your changes will be lost.')) actions.resetDemo();
            }}
          >
            <RotateCcw size={16} /> Reset demo data
          </button>
        </div>
      </Card>

      <HandoffModal open={handoffOpen} onClose={() => setHandoffOpen(false)} />
      <ConfirmDialog
        open={confirmTransfer}
        onClose={() => setConfirmTransfer(false)}
        title="Transfer admin?"
        body={`${memberName(data, transferTo)} will become Admin of ${data.org?.name}. You'll be changed to Editor and can't undo this yourself.`}
        confirmLabel="Transfer admin"
        onConfirm={() => {
          actions.transferAdmin(transferTo);
          setTransferTo('');
        }}
      />
    </div>
  );
}
