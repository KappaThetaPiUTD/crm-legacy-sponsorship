/**
 * AI features (frontend side).
 *
 * The real AI calls MUST happen on the backend (API keys never go in the browser).
 * Until the backend endpoints exist, these components use simple local "mock AI" so you can
 * build and demo the UI. Swap `mockDraft` / `mockExtract` for `api.draftEmail` / `api.extractFromNotes`.
 *
 * Human-in-the-loop rule from the requirements: AI output is ALWAYS an editable draft the
 * officer reviews before anything is sent or saved.
 */
import { useEffect, useState } from 'react';
import { Copy, Mail, Sparkles, Wand2 } from 'lucide-react';
import { useStore, type Store } from '../lib/store';
import { fromDateInput, INTERACTION_TYPES, money, toDateInput } from '../lib/format';
import type { InteractionType } from '../lib/types';
import { Field, Modal } from './ui';

export type DraftKind = 'first_ask' | 'follow_up' | 'renewal' | 'thank_you';

const KINDS: { id: DraftKind; label: string }[] = [
  { id: 'first_ask', label: 'First ask' },
  { id: 'follow_up', label: 'Follow-up' },
  { id: 'renewal', label: 'Renewal' },
  { id: 'thank_you', label: 'Thank-you' },
];

// TODO(backend): replace with `api.draftEmail(orgId, companyId, kind)`
function mockDraft(store: Store, companyId: string, kind: DraftKind): { subject: string; body: string } {
  const { data, session } = store;
  const company = data.companies.find((c) => c.id === companyId)!;
  const contact = data.contacts.find((c) => c.companyId === companyId && c.primary && c.active) ?? data.contacts.find((c) => c.companyId === companyId && c.active);
  const first = contact?.name.split(' ')[0] ?? 'there';
  const org = data.org?.name ?? 'our organization';
  const me = session?.name ?? '';
  const myTitle = store.membership?.title ? `\n${store.membership.title}, ${org}` : `\n${org}`;
  const reqs = data.requests.filter((r) => r.companyId === companyId).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const lastGift = reqs.find((r) => r.stage === 'received');
  const open = reqs.find((r) => ['prospect', 'contacted', 'in_talks'].includes(r.stage));
  const lastTalk = data.interactions.filter((i) => i.companyId === companyId).sort((a, b) => b.date.localeCompare(a.date))[0];

  switch (kind) {
    case 'first_ask':
      return {
        subject: `${org} x ${company.name}: sponsorship opportunity${open ? ` for ${open.purpose}` : ''}`,
        body: `Hi ${first},\n\nI'm ${me}, reaching out on behalf of ${org} at UT Dallas. We're a student organization that ${
          company.industry === 'Technology' ? 'brings together students passionate about technology and careers in tech' : 'connects students with professional and community opportunities'
        }.\n\n${open ? `This semester we're hosting ${open.purpose.toLowerCase()}, and we'd love for ${company.name} to be part of it.` : `We'd love to explore a sponsorship partnership with ${company.name}.`} Sponsors get direct visibility with our members through logo placement, event booths, and social media features.\n\nI've attached our sponsorship packet with tier details. Would you be open to a quick 15-minute call next week?\n\nBest,\n${me}${myTitle}`,
      };
    case 'follow_up':
      return {
        subject: `Following up${open ? `: ${open.purpose}` : ''}`,
        body: `Hi ${first},\n\nI wanted to follow up on ${lastTalk ? `our last conversation (${lastTalk.summary.replace(/\.$/, '').toLowerCase()})` : 'my previous email'}. ${
          open ? `We'd still love to have ${company.name} involved in ${open.purpose.toLowerCase()}${open.askAmount ? ` at the ${money(open.askAmount)} level` : ''}.` : ''
        }\n\nHappy to answer any questions or adjust the package to fit what works best for your team.\n\nThanks so much,\n${me}${myTitle}`,
      };
    case 'renewal':
      return {
        subject: `Partnering again this semester?`,
        body: `Hi ${first},\n\nThank you again for ${company.name}'s support${lastGift ? ` of our ${lastGift.purpose.toLowerCase()} in ${lastGift.semester} (${money(lastGift.receivedAmount)})` : ''}. It made a real difference for our members.\n\nWe're planning this semester's events now and would love to have ${company.name} back. I'd be glad to share what we have coming up and how we can make the partnership even more valuable for you.\n\nWould you have time for a short call in the next couple of weeks?\n\nBest,\n${me}${myTitle}`,
      };
    case 'thank_you':
      return {
        subject: `Thank you from ${org}!`,
        body: `Hi ${first},\n\nOn behalf of everyone at ${org}, thank you for ${company.name}'s generous support${lastGift ? ` of ${lastGift.purpose.toLowerCase()}` : ''}. ${
          lastGift ? `Your contribution of ${money(lastGift.receivedAmount)} ` : 'Your contribution '
        }helped us create a great experience for our members.\n\nWe'll share photos and highlights soon. We'd love to keep working together.\n\nWith gratitude,\n${me}${myTitle}`,
      };
  }
}

export function AiEmailDraft({ open, onClose, companyId, initialKind = 'first_ask' }: { open: boolean; onClose: () => void; companyId: string; initialKind?: DraftKind }) {
  const store = useStore();
  const [kind, setKind] = useState<DraftKind>(initialKind);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const contact = store.data.contacts.find((c) => c.companyId === companyId && c.primary && c.active);

  const generate = (k: DraftKind) => {
    setLoading(true);
    setCopied(false);
    // Simulated network delay so the loading state is visible
    setTimeout(() => {
      const d = mockDraft(store, companyId, k);
      setSubject(d.subject);
      setBody(d.body);
      setLoading(false);
    }, 500);
  };

  useEffect(() => {
    if (open) {
      setKind(initialKind);
      generate(initialKind);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, companyId]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopied(true);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={`Draft email · ${store.companyName(companyId)}`} wide>
      <div className="mb-4 flex flex-wrap gap-2">
        {KINDS.map((k) => (
          <button
            key={k.id}
            onClick={() => {
              setKind(k.id);
              generate(k.id);
            }}
            className={`rounded-full px-3 py-1.5 text-sm font-medium transition ${kind === k.id ? 'bg-ink-900 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <div className="mb-3 flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-700">
        <Sparkles size={14} /> AI draft. Review and edit before sending. Nothing is sent automatically.
      </div>
      {loading ? (
        <div className="space-y-3 py-4">
          {[80, 100, 95, 60].map((w, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-gray-100" style={{ width: `${w}%` }} />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          <Field label="To">
            <input className="input bg-gray-50" readOnly value={contact?.email ? `${contact.name} <${contact.email}>` : 'No primary contact email on file'} />
          </Field>
          <Field label="Subject">
            <input className="input" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label="Message">
            <textarea className="input min-h-[280px] font-[inherit] leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button className="btn-secondary" onClick={() => generate(kind)} disabled={loading}>
          <Wand2 size={16} /> Regenerate
        </button>
        <button className="btn-secondary" onClick={copy} disabled={loading}>
          <Copy size={16} /> {copied ? 'Copied!' : 'Copy'}
        </button>
        <a
          className={`btn-primary ${!contact?.email || loading ? 'pointer-events-none opacity-50' : ''}`}
          href={`mailto:${contact?.email ?? ''}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
        >
          <Mail size={16} /> Open in email app
        </a>
      </div>
    </Modal>
  );
}

// ---------------- Auto-log from pasted email / notes ----------------

interface Extracted {
  companyId: string;
  type: InteractionType;
  summary: string;
  amount?: number;
  followUpTitle: string;
  followUpDate: string;
}

// TODO(backend): replace with `api.extractFromNotes(orgId, text)` (LLM with a JSON schema).
function mockExtract(store: Store, text: string, companyId?: string): Extracted {
  const lower = text.toLowerCase();
  const company =
    (companyId && store.data.companies.find((c) => c.id === companyId)) ||
    store.data.companies.find((c) => lower.includes(c.name.toLowerCase())) ||
    store.data.companies.find((c) => store.data.contacts.some((p) => p.companyId === c.id && lower.includes(p.name.split(' ')[0].toLowerCase())));
  const amountMatch = text.match(/\$\s?([\d,]+(?:\.\d+)?)\s*(k)?/i);
  const amount = amountMatch ? Number(amountMatch[1].replace(/,/g, '')) * (amountMatch[2] ? 1000 : 1) : undefined;
  const type: InteractionType = /call|phone|spoke/.test(lower) ? 'call' : /met|meeting|zoom|coffee/.test(lower) ? 'meeting' : /career fair|booth/.test(lower) ? 'career_fair' : 'email';
  let days = 7;
  if (/tomorrow/.test(lower)) days = 1;
  else if (/next week/.test(lower)) days = 7;
  else if (/two weeks|2 weeks/.test(lower)) days = 14;
  else if (/next month/.test(lower)) days = 30;
  else if (/next semester/.test(lower)) days = 120;
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/).filter(Boolean);
  const nextStep = sentences.find((s) => /(send|follow|schedule|reach|call|email|share|confirm)/i.test(s) && /(will|need|should|please|next|asked)/i.test(s));
  return {
    companyId: company?.id ?? '',
    type,
    summary: sentences.slice(0, 2).join(' ').slice(0, 280),
    amount,
    followUpTitle: nextStep ? nextStep.replace(/^(i|we)\s+(will|need to|should)\s+/i, '').replace(/[.!]$/, '').slice(0, 90) : '',
    followUpDate: toDateInput(new Date(Date.now() + days * 86400000).toISOString()),
  };
}

export function AiNotesImport({ open, onClose, companyId }: { open: boolean; onClose: () => void; companyId?: string }) {
  const store = useStore();
  const [text, setText] = useState('');
  const [result, setResult] = useState<Extracted | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (open) {
      setText('');
      setResult(null);
    }
  }, [open]);

  const extract = () => {
    setLoading(true);
    setTimeout(() => {
      setResult(mockExtract(store, text, companyId));
      setLoading(false);
    }, 500);
  };

  const save = () => {
    if (!result?.companyId) return;
    store.actions.addInteraction({ companyId: result.companyId, type: result.type, date: new Date().toISOString(), summary: result.summary + (result.amount ? ` (Amount discussed: ${money(result.amount)})` : '') });
    if (result.followUpTitle.trim()) {
      store.actions.saveFollowUp({ companyId: result.companyId, title: result.followUpTitle.trim(), dueDate: fromDateInput(result.followUpDate), assigneeId: store.session?.userId ?? '' });
    }
    onClose();
  };

  const set = <K extends keyof Extracted>(k: K, v: Extracted[K]) => setResult((r) => (r ? { ...r, [k]: v } : r));

  return (
    <Modal open={open} onClose={onClose} title="Auto-log from email or notes" wide>
      {!result ? (
        <>
          <p className="mb-3 text-sm text-gray-500">Paste an email thread or rough meeting notes. AI will pull out the company, summary, amount, and next step so you can review them.</p>
          <textarea
            className="input min-h-[220px]"
            autoFocus
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={'e.g. Had a call with Jamie from Raising Cane\'s. They can do $1,750 for chapter catering. I will send the invoice details next week.'}
          />
          <div className="mt-5 flex justify-end gap-3">
            <button className="btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-green" onClick={extract} disabled={text.trim().length < 10 || loading}>
              <Sparkles size={16} /> {loading ? 'Reading…' : 'Extract details'}
            </button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-700">
            <Sparkles size={14} /> Review the AI's suggestions. Nothing is saved until you click Save.
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Company">
              <select className="input" value={result.companyId} onChange={(e) => set('companyId', e.target.value)}>
                <option value="">Couldn't detect. Pick one…</option>
                {store.data.companies.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Type">
              <select className="input" value={result.type} onChange={(e) => set('type', e.target.value as InteractionType)}>
                {INTERACTION_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          <Field label="Summary">
            <textarea className="input min-h-[90px]" value={result.summary} onChange={(e) => set('summary', e.target.value)} />
          </Field>
          <Field label="Amount discussed ($)">
            <input className="input" type="number" value={result.amount ?? ''} onChange={(e) => set('amount', e.target.value ? Number(e.target.value) : undefined)} />
          </Field>
          <div className="grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-[1fr_auto]">
            <Field label="Follow-up (leave blank to skip)">
              <input className="input" value={result.followUpTitle} onChange={(e) => set('followUpTitle', e.target.value)} />
            </Field>
            <Field label="Due">
              <input className="input" type="date" value={result.followUpDate} onChange={(e) => set('followUpDate', e.target.value)} />
            </Field>
          </div>
          <div className="flex justify-between gap-3 pt-2">
            <button className="btn-ghost" onClick={() => setResult(null)}>
              ← Back
            </button>
            <button className="btn-primary" onClick={save} disabled={!result.companyId}>
              Save interaction
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
