import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Archive, ArchiveRestore, ArrowLeft, Briefcase, Globe, Mail, MapPin, MessageSquare, Pencil, Phone, PhoneCall, Plus, Sparkles, Users } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Contact, FollowUp, InteractionType, SponsorshipRequest } from '../lib/types';
import { dueLabel, INTERACTION_TYPES, money, relativeDay, shortDate } from '../lib/format';
import { lastContact, memberName, totalGiven } from '../lib/selectors';
import { Card, CardHeader, CompanyAvatar, ConfirmDialog, EmptyState, Pill, StagePill } from '../components/ui';
import { CompanyForm, ContactForm, FollowUpForm, InteractionForm, RequestForm } from '../components/forms';
import { AiEmailDraft, AiNotesImport } from '../components/ai';
import NotFound from './NotFound';

const typeIcon: Record<InteractionType, typeof Mail> = { email: Mail, call: PhoneCall, meeting: Users, career_fair: Briefcase, other: MessageSquare };

export default function CompanyProfile() {
  const { id = '' } = useParams();
  const { data, can, actions } = useStore();
  const company = data.companies.find((c) => c.id === id);

  const [editOpen, setEditOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [draftOpen, setDraftOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [interactionOpen, setInteractionOpen] = useState(false);
  const [contactEdit, setContactEdit] = useState<Contact | 'new' | null>(null);
  const [requestEdit, setRequestEdit] = useState<SponsorshipRequest | 'new' | null>(null);
  const [followUpEdit, setFollowUpEdit] = useState<FollowUp | 'new' | null>(null);

  if (!company) return <NotFound />;

  const contacts = data.contacts.filter((c) => c.companyId === id).sort((a, b) => Number(b.primary) - Number(a.primary) || Number(b.active) - Number(a.active));
  const requests = data.requests.filter((r) => r.companyId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const interactions = data.interactions.filter((i) => i.companyId === id).sort((a, b) => b.date.localeCompare(a.date));
  const followUps = data.followUps.filter((f) => f.companyId === id).sort((a, b) => Number(a.done) - Number(b.done) || a.dueDate.localeCompare(b.dueDate));
  const given = totalGiven(data, id);
  const primary = contacts.find((c) => c.primary && c.active);
  const last = lastContact(data, id);
  const partnerships = data.partnerships.filter((p) => p.companyId === id);

  return (
    <div>
      <Link to="/companies" className="mb-4 inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-900">
        <ArrowLeft size={16} /> Companies
      </Link>

      {company.archived && (
        <div className="mb-4 flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This company is archived. Its history is kept but it's hidden from lists.
          {can.edit && (
            <button className="font-semibold" onClick={() => actions.updateCompany(id, { archived: false })}>
              Restore
            </button>
          )}
        </div>
      )}

      {/* Header */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <CompanyAvatar name={company.name} size="lg" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-semibold tracking-tight">{company.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500">
              <span>{company.industry}</span>
              {company.location && (
                <span className="flex items-center gap-1">
                  <MapPin size={14} /> {company.location}
                </span>
              )}
              {company.website && (
                <a href={company.website.startsWith('http') ? company.website : `https://${company.website}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-brand-700">
                  <Globe size={14} /> {company.website}
                </a>
              )}
            </div>
            {company.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {company.tags.map((t) => (
                  <Pill key={t}>{t}</Pill>
                ))}
              </div>
            )}
          </div>
          {can.edit && (
            <div className="flex flex-wrap gap-2">
              <button className="btn-green" onClick={() => setDraftOpen(true)}>
                <Sparkles size={16} /> Draft email
              </button>
              <button className="btn-secondary" onClick={() => setInteractionOpen(true)}>
                <Plus size={16} /> Log interaction
              </button>
              <button className="btn-secondary px-3" onClick={() => setEditOpen(true)} aria-label="Edit company" title="Edit">
                <Pencil size={16} />
              </button>
              <button
                className="btn-secondary px-3"
                onClick={() => (company.archived ? actions.updateCompany(id, { archived: false }) : setArchiveOpen(true))}
                aria-label={company.archived ? 'Restore company' : 'Archive company'}
                title={company.archived ? 'Restore' : 'Archive'}
              >
                {company.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />}
              </button>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 border-t border-gray-100 pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-gray-500">Total given</p>
            <p className="mt-1 text-xl font-semibold">{money(given)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Requests</p>
            <p className="mt-1 text-xl font-semibold">{requests.length}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Last contact</p>
            <p className="mt-1 text-xl font-semibold">{relativeDay(last)}</p>
          </div>
          <div>
            <p className="text-xs text-gray-500">Primary contact</p>
            <p className="mt-1 truncate text-xl font-semibold">{primary?.name ?? '—'}</p>
          </div>
        </div>
        {company.notes && <p className="mt-5 rounded-xl bg-gray-50 px-4 py-3 text-sm text-gray-700">{company.notes}</p>}
      </Card>

      <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {/* Requests */}
          <Card>
            <CardHeader
              title="Sponsorship requests"
              subtitle="Every ask, past and present"
              action={
                can.edit && (
                  <button className="btn-ghost text-sm" onClick={() => setRequestEdit('new')}>
                    <Plus size={16} /> New
                  </button>
                )
              }
            />
            {requests.length === 0 ? (
              <EmptyState title="No requests yet" body="Create a request when you're ready to make an ask." />
            ) : (
              <ul className="mt-3 divide-y divide-gray-100">
                {requests.map((r) => (
                  <li key={r.id}>
                    <button onClick={() => can.edit && setRequestEdit(r)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left hover:bg-gray-50" disabled={!can.edit}>
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">{r.purpose}</p>
                        <p className="text-xs text-gray-500">
                          {r.semester}
                          {r.tier ? ` · ${r.tier}` : ''} · {memberName(data, r.ownerId)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-semibold">{money(r.receivedAmount ?? r.committedAmount ?? r.askAmount)}</p>
                        <p className="text-xs text-gray-500">{r.stage === 'received' ? `received ${shortDate(r.receivedDate)}` : r.stage === 'committed' ? 'committed' : 'ask'}</p>
                      </div>
                      <StagePill stage={r.stage} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {partnerships.length > 0 && (
              <div className="border-t border-gray-100 px-5 py-3 text-sm text-gray-600">
                In-kind: {partnerships.map((p) => `${p.item} (${p.quantity})`).join(', ')}
              </div>
            )}
          </Card>

          {/* Timeline */}
          <Card>
            <CardHeader
              title="Interaction history"
              subtitle="Emails, calls, meetings, and career fairs"
              action={
                can.edit && (
                  <button className="btn-ghost text-sm" onClick={() => setNotesOpen(true)}>
                    <Sparkles size={16} /> Paste notes
                  </button>
                )
              }
            />
            {interactions.length === 0 ? (
              <EmptyState title="No interactions logged" body="Log your first email or call to start the timeline." />
            ) : (
              <ol className="relative mx-5 my-5 space-y-6 border-l border-gray-200 pl-6">
                {interactions.map((i) => {
                  const Icon = typeIcon[i.type];
                  const who = data.contacts.find((c) => c.id === i.contactId);
                  return (
                    <li key={i.id} className="relative">
                      <span className="absolute -left-[37px] flex h-7 w-7 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500">
                        <Icon size={14} />
                      </span>
                      <p className="text-xs text-gray-500">
                        {INTERACTION_TYPES.find((t) => t.id === i.type)?.label} · {shortDate(i.date)} · {memberName(data, i.authorId)}
                        {who ? ` with ${who.name}` : ''}
                      </p>
                      <p className="mt-1 text-sm text-gray-800">{i.summary}</p>
                    </li>
                  );
                })}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          {/* Contacts */}
          <Card>
            <CardHeader
              title="Contacts"
              action={
                can.edit && (
                  <button className="btn-ghost text-sm" onClick={() => setContactEdit('new')}>
                    <Plus size={16} /> Add
                  </button>
                )
              }
            />
            {contacts.length === 0 ? (
              <EmptyState title="No contacts yet" />
            ) : (
              <ul className="mt-3 divide-y divide-gray-100">
                {contacts.map((c) => (
                  <li key={c.id} className={`px-5 py-3.5 ${c.active ? '' : 'opacity-60'}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 font-medium">
                          {c.name}
                          {c.primary && c.active && <Pill tone="green">Primary</Pill>}
                          {!c.active && <Pill>Inactive</Pill>}
                        </p>
                        {c.title && <p className="text-xs text-gray-500">{c.title}</p>}
                      </div>
                      {can.edit && (
                        <button onClick={() => setContactEdit(c)} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 hover:text-gray-700" aria-label={`Edit ${c.name}`}>
                          <Pencil size={14} />
                        </button>
                      )}
                    </div>
                    <div className="mt-2 space-y-1 text-sm">
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="flex items-center gap-2 text-gray-600 hover:text-brand-700">
                          <Mail size={14} /> <span className="truncate">{c.email}</span>
                        </a>
                      )}
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="flex items-center gap-2 text-gray-600 hover:text-brand-700">
                          <Phone size={14} /> {c.phone}
                        </a>
                      )}
                      {c.relationshipOwnerId && <p className="text-xs text-gray-500">Relationship: {memberName(data, c.relationshipOwnerId)}</p>}
                      {c.notes && <p className="text-xs text-gray-500">{c.notes}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Follow-ups */}
          <Card>
            <CardHeader
              title="Follow-ups"
              action={
                can.edit && (
                  <button className="btn-ghost text-sm" onClick={() => setFollowUpEdit('new')}>
                    <Plus size={16} /> Add
                  </button>
                )
              }
            />
            {followUps.length === 0 ? (
              <EmptyState title="No follow-ups" />
            ) : (
              <ul className="mt-3 divide-y divide-gray-100">
                {followUps.map((f) => {
                  const d = dueLabel(f.dueDate);
                  return (
                    <li key={f.id} className="flex items-start gap-3 px-5 py-3">
                      <input type="checkbox" className="mt-1 h-4 w-4 accent-brand-600" checked={f.done} disabled={!can.edit} onChange={() => actions.toggleFollowUp(f.id)} aria-label={`Mark "${f.title}" done`} />
                      <button className="min-w-0 flex-1 text-left" onClick={() => can.edit && setFollowUpEdit(f)} disabled={!can.edit}>
                        <p className={`text-sm font-medium ${f.done ? 'text-gray-500 line-through' : ''}`}>{f.title}</p>
                        <p className="text-xs text-gray-500">
                          {memberName(data, f.assigneeId)} · <span className={!f.done && d.tone === 'red' ? 'text-red-600' : ''}>{f.done ? 'Done' : d.text}</span>
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <CompanyForm open={editOpen} onClose={() => setEditOpen(false)} company={company} />
      <ConfirmDialog
        open={archiveOpen}
        onClose={() => setArchiveOpen(false)}
        title="Archive company?"
        body={`${company.name} will be hidden from lists, but all of its history stays saved. You can restore it any time.`}
        confirmLabel="Archive"
        onConfirm={() => actions.updateCompany(id, { archived: true })}
      />
      <AiEmailDraft open={draftOpen} onClose={() => setDraftOpen(false)} companyId={id} initialKind={given > 0 ? 'renewal' : interactions.length ? 'follow_up' : 'first_ask'} />
      <AiNotesImport open={notesOpen} onClose={() => setNotesOpen(false)} companyId={id} />
      <InteractionForm open={interactionOpen} onClose={() => setInteractionOpen(false)} companyId={id} />
      <ContactForm open={contactEdit !== null} onClose={() => setContactEdit(null)} companyId={id} contact={contactEdit === 'new' || !contactEdit ? undefined : contactEdit} />
      <RequestForm open={requestEdit !== null} onClose={() => setRequestEdit(null)} companyId={id} request={requestEdit === 'new' || !requestEdit ? undefined : requestEdit} />
      <FollowUpForm open={followUpEdit !== null} onClose={() => setFollowUpEdit(null)} companyId={id} followUp={followUpEdit === 'new' || !followUpEdit ? undefined : followUpEdit} />
    </div>
  );
}
