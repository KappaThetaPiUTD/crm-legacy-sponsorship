// Every add/edit form in the app, each wrapped in a modal.
import { useEffect, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Company, Contact, FollowUp, InteractionType, Partnership, PartnershipStage, SponsorshipRequest, Stage } from '../lib/types';
import { fromDateInput, INDUSTRIES, INTERACTION_TYPES, PARTNERSHIP_STAGES, semesterOf, semesterOptions, STAGES, toDateInput } from '../lib/format';
import { Field, FormActions, Modal } from './ui';

/** Keeps a form's fields in state and resets them whenever the modal opens. */
function useFormState<T>(open: boolean, initial: () => T) {
  const [v, setV] = useState<T>(initial);
  useEffect(() => {
    if (open) setV(initial());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const set = <K extends keyof T>(key: K, value: T[K]) => setV((prev) => ({ ...prev, [key]: value }));
  return [v, set] as const;
}

const num = (s: string) => (s.trim() === '' ? undefined : Math.max(0, Number(s)));

function CompanySelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useStore();
  const companies = data.companies.filter((c) => !c.archived || c.id === value).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <select className="input" required value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">Select a company…</option>
      {companies.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  );
}

function MemberSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useStore();
  return (
    <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
      {data.members
        .filter((m) => m.status === 'active' && m.role !== 'viewer')
        .map((m) => (
          <option key={m.userId} value={m.userId}>
            {m.name}
          </option>
        ))}
    </select>
  );
}

// ---------------- Company ----------------
export function CompanyForm({ open, onClose, company, onCreated }: { open: boolean; onClose: () => void; company?: Company; onCreated?: (id: string) => void }) {
  const { data, actions } = useStore();
  const [v, set] = useFormState(open, () => ({
    name: company?.name ?? '',
    industry: company?.industry ?? 'Technology',
    website: company?.website ?? '',
    location: company?.location ?? '',
    tags: company?.tags.join(', ') ?? '',
    notes: company?.notes ?? '',
  }));

  const duplicate =
    !company && v.name.trim().length > 2
      ? data.companies.find((c) => c.name.toLowerCase().replace(/[^a-z0-9]/g, '') === v.name.toLowerCase().replace(/[^a-z0-9]/g, ''))
      : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const payload = {
      name: v.name.trim(),
      industry: v.industry,
      website: v.website.trim() || undefined,
      location: v.location.trim() || undefined,
      tags: v.tags.split(',').map((t) => t.trim()).filter(Boolean),
      notes: v.notes.trim() || undefined,
    };
    if (company) actions.updateCompany(company.id, payload);
    else onCreated?.(actions.addCompany(payload));
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={company ? 'Edit company' : 'Add company'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Company name">
          <input className="input" required autoFocus value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Texas Instruments" />
        </Field>
        {duplicate && (
          <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
            Heads up: <b>{duplicate.name}</b> is already in your list{duplicate.archived ? ' (archived)' : ''}.
          </p>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Industry">
            <select className="input" value={v.industry} onChange={(e) => set('industry', e.target.value)}>
              {INDUSTRIES.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </Field>
          <Field label="Location">
            <input className="input" value={v.location} onChange={(e) => set('location', e.target.value)} placeholder="Dallas, TX" />
          </Field>
        </div>
        <Field label="Website">
          <input className="input" value={v.website} onChange={(e) => set('website', e.target.value)} placeholder="company.com" />
        </Field>
        <Field label="Tags" hint="Comma separated, e.g. tech, local, alumni-owned">
          <input className="input" value={v.tags} onChange={(e) => set('tags', e.target.value)} />
        </Field>
        <Field label="Notes">
          <textarea className="input min-h-[80px]" value={v.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <FormActions onCancel={onClose} submitLabel={company ? 'Save changes' : 'Add company'} />
      </form>
    </Modal>
  );
}

// ---------------- Contact ----------------
export function ContactForm({ open, onClose, companyId, contact }: { open: boolean; onClose: () => void; companyId: string; contact?: Contact }) {
  const { data, actions } = useStore();
  const isFirst = !data.contacts.some((c) => c.companyId === companyId);
  const [v, set] = useFormState(open, () => ({
    name: contact?.name ?? '',
    title: contact?.title ?? '',
    email: contact?.email ?? '',
    phone: contact?.phone ?? '',
    linkedin: contact?.linkedin ?? '',
    notes: contact?.notes ?? '',
    primary: contact?.primary ?? isFirst,
    active: contact?.active ?? true,
    relationshipOwnerId: contact?.relationshipOwnerId ?? '',
  }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    actions.saveContact({
      id: contact?.id,
      companyId,
      name: v.name.trim(),
      title: v.title.trim() || undefined,
      email: v.email.trim() || undefined,
      phone: v.phone.trim() || undefined,
      linkedin: v.linkedin.trim() || undefined,
      notes: v.notes.trim() || undefined,
      primary: v.primary,
      active: v.active,
      relationshipOwnerId: v.relationshipOwnerId || undefined,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={contact ? 'Edit contact' : 'Add contact'}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name">
            <input className="input" required autoFocus value={v.name} onChange={(e) => set('name', e.target.value)} />
          </Field>
          <Field label="Title">
            <input className="input" value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="Campus Recruiter" />
          </Field>
          <Field label="Email">
            <input className="input" type="email" value={v.email} onChange={(e) => set('email', e.target.value)} />
          </Field>
          <Field label="Phone">
            <input className="input" value={v.phone} onChange={(e) => set('phone', e.target.value)} />
          </Field>
        </div>
        <Field label="LinkedIn">
          <input className="input" value={v.linkedin} onChange={(e) => set('linkedin', e.target.value)} placeholder="linkedin.com/in/…" />
        </Field>
        <Field label="Relationship owner" hint='Which member knows this person, e.g. "warm intro through Jake"'>
          <select className="input" value={v.relationshipOwnerId} onChange={(e) => set('relationshipOwnerId', e.target.value)}>
            <option value="">No one yet</option>
            {data.members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Notes">
          <textarea className="input min-h-[70px]" value={v.notes} onChange={(e) => set('notes', e.target.value)} placeholder="Prefers email…" />
        </Field>
        <div className="flex flex-wrap gap-6 text-sm">
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={v.primary} onChange={(e) => set('primary', e.target.checked)} />
            Primary contact
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={!v.active} onChange={(e) => set('active', !e.target.checked)} />
            No longer at company
          </label>
        </div>
        <FormActions onCancel={onClose} submitLabel={contact ? 'Save changes' : 'Add contact'} />
      </form>
    </Modal>
  );
}

// ---------------- Sponsorship request ----------------
export function RequestForm({
  open,
  onClose,
  request,
  companyId,
  defaultStage = 'prospect',
}: {
  open: boolean;
  onClose: () => void;
  request?: SponsorshipRequest;
  companyId?: string;
  defaultStage?: Stage;
}) {
  const { data, session, actions } = useStore();
  const [v, set] = useFormState(open, () => ({
    companyId: request?.companyId ?? companyId ?? '',
    contactId: request?.contactId ?? '',
    purpose: request?.purpose ?? '',
    semester: request?.semester ?? semesterOf(),
    tier: request?.tier ?? '',
    askAmount: request?.askAmount?.toString() ?? '',
    stage: request?.stage ?? defaultStage,
    committedAmount: request?.committedAmount?.toString() ?? '',
    committedDate: toDateInput(request?.committedDate),
    receivedAmount: request?.receivedAmount?.toString() ?? '',
    receivedDate: toDateInput(request?.receivedDate),
    ownerId: request?.ownerId ?? session?.userId ?? '',
  }));

  const contacts = data.contacts.filter((c) => c.companyId === v.companyId && c.active);
  const showCommitted = v.stage === 'committed' || v.stage === 'received';

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const ask = num(v.askAmount) ?? 0;
    const committed = showCommitted ? num(v.committedAmount) ?? ask : undefined;
    actions.saveRequest({
      id: request?.id,
      companyId: v.companyId,
      contactId: v.contactId || undefined,
      purpose: v.purpose.trim(),
      semester: v.semester,
      tier: v.tier.trim() || undefined,
      askAmount: ask,
      stage: v.stage,
      committedAmount: committed,
      committedDate: showCommitted ? (v.committedDate ? fromDateInput(v.committedDate) : new Date().toISOString()) : undefined,
      receivedAmount: v.stage === 'received' ? num(v.receivedAmount) ?? committed : undefined,
      receivedDate: v.stage === 'received' ? (v.receivedDate ? fromDateInput(v.receivedDate) : new Date().toISOString()) : undefined,
      ownerId: v.ownerId,
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={request ? 'Edit request' : 'New sponsorship request'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Company">
          <CompanySelect value={v.companyId} onChange={(id) => (set('companyId', id), set('contactId', ''))} />
        </Field>
        <Field label="Contact">
          <select className="input" value={v.contactId} onChange={(e) => set('contactId', e.target.value)} disabled={!v.companyId}>
            <option value="">{contacts.length ? 'Select a contact…' : 'No contacts yet'}</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
                {c.title ? ` · ${c.title}` : ''}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Event or purpose">
          <input className="input" required value={v.purpose} onChange={(e) => set('purpose', e.target.value)} placeholder="Career night" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Ask amount ($)">
            <input className="input" type="number" min="0" required value={v.askAmount} onChange={(e) => set('askAmount', e.target.value)} placeholder="2500" />
          </Field>
          <Field label="Tier">
            <input className="input" list="tiers" value={v.tier} onChange={(e) => set('tier', e.target.value)} placeholder="Gold" />
            <datalist id="tiers">
              <option value="Bronze" />
              <option value="Silver" />
              <option value="Gold" />
              <option value="Platinum" />
            </datalist>
          </Field>
          <Field label="Semester">
            <select className="input" value={v.semester} onChange={(e) => set('semester', e.target.value)}>
              {semesterOptions().map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Stage">
            <select className="input" value={v.stage} onChange={(e) => set('stage', e.target.value as Stage)}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {showCommitted && (
          <div className="grid grid-cols-1 gap-4 rounded-xl bg-violet-50/60 p-4 sm:grid-cols-2">
            <Field label="Committed amount ($)">
              <input className="input" type="number" min="0" value={v.committedAmount} onChange={(e) => set('committedAmount', e.target.value)} placeholder={v.askAmount || '0'} />
            </Field>
            <Field label="Committed on">
              <input className="input" type="date" value={v.committedDate} onChange={(e) => set('committedDate', e.target.value)} />
            </Field>
            {v.stage === 'received' && (
              <>
                <Field label="Received amount ($)">
                  <input
                    className="input"
                    type="number"
                    min="0"
                    value={v.receivedAmount}
                    onChange={(e) => set('receivedAmount', e.target.value)}
                    placeholder={v.committedAmount || v.askAmount || '0'}
                  />
                </Field>
                <Field label="Received on">
                  <input className="input" type="date" value={v.receivedDate} onChange={(e) => set('receivedDate', e.target.value)} />
                </Field>
              </>
            )}
          </div>
        )}
        <Field label="Officer responsible">
          <MemberSelect value={v.ownerId} onChange={(id) => set('ownerId', id)} />
        </Field>
        <FormActions
          onCancel={onClose}
          submitLabel={request ? 'Save changes' : 'Create request'}
          extra={
            request && (
              <button
                type="button"
                className="btn-ghost text-red-600 hover:bg-red-50"
                onClick={() => {
                  if (confirm('Delete this request? This cannot be undone.')) {
                    actions.deleteRequest(request.id);
                    onClose();
                  }
                }}
              >
                <Trash2 size={16} /> Delete
              </button>
            )
          }
        />
      </form>
    </Modal>
  );
}

// ---------------- Partnership (in-kind) ----------------
export function PartnershipForm({ open, onClose, partnership }: { open: boolean; onClose: () => void; partnership?: Partnership }) {
  const { session, actions } = useStore();
  const [v, set] = useFormState(open, () => ({
    companyId: partnership?.companyId ?? '',
    item: partnership?.item ?? '',
    quantity: partnership?.quantity ?? '',
    estValue: partnership?.estValue?.toString() ?? '',
    stage: partnership?.stage ?? ('in_talks' as PartnershipStage),
    expectedDate: toDateInput(partnership?.expectedDate),
    notes: partnership?.notes ?? '',
    semester: partnership?.semester ?? semesterOf(),
  }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    actions.savePartnership({
      id: partnership?.id,
      companyId: v.companyId,
      item: v.item.trim(),
      quantity: v.quantity.trim(),
      estValue: num(v.estValue),
      stage: v.stage,
      expectedDate: v.expectedDate ? fromDateInput(v.expectedDate) : undefined,
      notes: v.notes.trim() || undefined,
      semester: v.semester,
      ownerId: partnership?.ownerId ?? session?.userId ?? '',
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={partnership ? 'Edit partnership' : 'New product partnership'}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Company">
          <CompanySelect value={v.companyId} onChange={(id) => set('companyId', id)} />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Item or service">
            <input className="input" required value={v.item} onChange={(e) => set('item', e.target.value)} placeholder="Energy drinks" />
          </Field>
          <Field label="Quantity">
            <input className="input" required value={v.quantity} onChange={(e) => set('quantity', e.target.value)} placeholder="20 cases" />
          </Field>
          <Field label="Estimated value ($)">
            <input className="input" type="number" min="0" value={v.estValue} onChange={(e) => set('estValue', e.target.value)} />
          </Field>
          <Field label="Stage">
            <select className="input" value={v.stage} onChange={(e) => set('stage', e.target.value as PartnershipStage)}>
              {PARTNERSHIP_STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Expected delivery">
            <input className="input" type="date" value={v.expectedDate} onChange={(e) => set('expectedDate', e.target.value)} />
          </Field>
          <Field label="Semester">
            <select className="input" value={v.semester} onChange={(e) => set('semester', e.target.value)}>
              {semesterOptions().map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="Notes">
          <textarea className="input min-h-[70px]" value={v.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        <FormActions onCancel={onClose} submitLabel={partnership ? 'Save changes' : 'Add partnership'} />
      </form>
    </Modal>
  );
}

// ---------------- Interaction ----------------
export function InteractionForm({ open, onClose, companyId }: { open: boolean; onClose: () => void; companyId?: string }) {
  const { data, session, actions } = useStore();
  const [v, set] = useFormState(open, () => ({
    companyId: companyId ?? '',
    contactId: '',
    type: 'email' as InteractionType,
    date: toDateInput(new Date().toISOString()),
    summary: '',
    addFollowUp: false,
    followUpTitle: '',
    followUpDate: toDateInput(new Date(Date.now() + 7 * 86400000).toISOString()),
  }));
  const contacts = data.contacts.filter((c) => c.companyId === v.companyId && c.active);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    actions.addInteraction({ companyId: v.companyId, contactId: v.contactId || undefined, type: v.type, date: fromDateInput(v.date), summary: v.summary.trim() });
    if (v.addFollowUp && v.followUpTitle.trim()) {
      actions.saveFollowUp({ companyId: v.companyId, title: v.followUpTitle.trim(), dueDate: fromDateInput(v.followUpDate), assigneeId: session?.userId ?? '' });
    }
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title="Log interaction">
      <form onSubmit={submit} className="space-y-4">
        {!companyId && (
          <Field label="Company">
            <CompanySelect value={v.companyId} onChange={(id) => (set('companyId', id), set('contactId', ''))} />
          </Field>
        )}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Type">
            <select className="input" value={v.type} onChange={(e) => set('type', e.target.value as InteractionType)}>
              {INTERACTION_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Date">
            <input className="input" type="date" required value={v.date} onChange={(e) => set('date', e.target.value)} />
          </Field>
        </div>
        <Field label="Contact">
          <select className="input" value={v.contactId} onChange={(e) => set('contactId', e.target.value)} disabled={!v.companyId}>
            <option value="">Not specified</option>
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Summary">
          <textarea className="input min-h-[90px]" required value={v.summary} onChange={(e) => set('summary', e.target.value)} placeholder="What was discussed? Any amounts or next steps?" />
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={v.addFollowUp} onChange={(e) => set('addFollowUp', e.target.checked)} />
          Add a follow-up
        </label>
        {v.addFollowUp && (
          <div className="grid grid-cols-1 gap-4 rounded-xl bg-gray-50 p-4 sm:grid-cols-[1fr_auto]">
            <Field label="Follow-up task">
              <input className="input" required value={v.followUpTitle} onChange={(e) => set('followUpTitle', e.target.value)} placeholder="Send revised proposal" />
            </Field>
            <Field label="Due">
              <input className="input" type="date" value={v.followUpDate} onChange={(e) => set('followUpDate', e.target.value)} />
            </Field>
          </div>
        )}
        <FormActions onCancel={onClose} submitLabel="Log interaction" />
      </form>
    </Modal>
  );
}

// ---------------- Follow-up ----------------
export function FollowUpForm({ open, onClose, companyId, followUp }: { open: boolean; onClose: () => void; companyId?: string; followUp?: FollowUp }) {
  const { session, actions } = useStore();
  const [v, set] = useFormState(open, () => ({
    companyId: followUp?.companyId ?? companyId ?? '',
    title: followUp?.title ?? '',
    dueDate: toDateInput(followUp?.dueDate ?? new Date(Date.now() + 3 * 86400000).toISOString()),
    assigneeId: followUp?.assigneeId ?? session?.userId ?? '',
  }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    actions.saveFollowUp({ id: followUp?.id, companyId: v.companyId, title: v.title.trim(), dueDate: fromDateInput(v.dueDate), assigneeId: v.assigneeId });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={followUp ? 'Edit follow-up' : 'New follow-up'}>
      <form onSubmit={submit} className="space-y-4">
        {!companyId && (
          <Field label="Company">
            <CompanySelect value={v.companyId} onChange={(id) => set('companyId', id)} />
          </Field>
        )}
        <Field label="Task">
          <input className="input" required autoFocus value={v.title} onChange={(e) => set('title', e.target.value)} placeholder="Schedule intro call with Rachel" />
        </Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Due date">
            <input className="input" type="date" required value={v.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
          </Field>
          <Field label="Assigned to">
            <MemberSelect value={v.assigneeId} onChange={(id) => set('assigneeId', id)} />
          </Field>
        </div>
        <FormActions onCancel={onClose} submitLabel={followUp ? 'Save changes' : 'Add follow-up'} />
      </form>
    </Modal>
  );
}
