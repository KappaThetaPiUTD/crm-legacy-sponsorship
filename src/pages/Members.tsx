import { useState } from 'react'
import type { FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { useStore } from '../store/context'
import { Field, Modal, PageHeader } from '../components/ui'
import type { Role } from '../data/mock'
import { btnPrimary, btnSecondary, initials, inputClass } from '../lib/format'

const roles: { id: Role; blurb: string }[] = [
  { id: 'Admin', blurb: 'Full control, manages members, can transfer ownership' },
  { id: 'Editor', blurb: 'Adds and edits companies, requests and follow-ups' },
  { id: 'Viewer', blurb: 'Read-only, for checking totals' },
]

const roleStyle: Record<Role, string> = {
  Admin: 'bg-green-100 text-green-800',
  Editor: 'bg-blue-50 text-blue-700',
  Viewer: 'bg-slate-100 text-slate-600',
}

export default function Members() {
  const { data, currentUser, setMemberRole, live } = useStore()
  const [inviteOpen, setInviteOpen] = useState(false)
  // Live mode: invitations and roles are managed in Supabase for now.
  const isAdmin = currentUser.role === 'Admin' && !live
  const adminCount = data.members.filter((m) => m.role === 'Admin').length

  return (
    <div>
      <PageHeader
        title="Members"
        subtitle={`Manage access and roles for ${data.orgName}.`}
        actions={isAdmin && <button className={btnPrimary} onClick={() => setInviteOpen(true)}><UserPlus size={14} /> Invite member</button>}
      />

      {live && (
        <p className="mb-4 rounded-lg bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
          These are the real members of your workspace. Inviting members and changing roles is done by an admin in Supabase for now.
        </p>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.members.map((m) => {
          const lastAdmin = m.role === 'Admin' && adminCount === 1
          return (
            <section key={m.id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-xs font-semibold text-blue-700">{initials(m.name)}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{m.name}{m.id === currentUser.id && <span className="font-normal text-slate-400"> (you)</span>}</p>
                  <p className="truncate text-xs text-slate-500">{m.title}{m.email ? ` · ${m.email}` : ''}</p>
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className={`rounded-md px-2 py-0.5 text-[11px] font-medium ${roleStyle[m.role]}`}>{m.role}</span>
                {isAdmin && (
                  <select
                    aria-label={`Change ${m.name}'s role`}
                    value={m.role}
                    disabled={lastAdmin}
                    title={lastAdmin ? 'An organization needs at least one Admin' : undefined}
                    onChange={(e) => setMemberRole(m.id, e.target.value as Role)}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-600 disabled:opacity-50"
                  >
                    {roles.map((r) => <option key={r.id} value={r.id}>{r.id}</option>)}
                  </select>
                )}
              </div>
            </section>
          )
        })}
      </div>

      <section className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-5">
        <h2 className="text-sm font-medium">Roles</h2>
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {roles.map((r) => (
            <li key={r.id} className="text-xs text-slate-600">
              <span className={`mb-1 inline-block rounded-md px-2 py-0.5 text-[11px] font-medium ${roleStyle[r.id]}`}>{r.id}</span>
              <p>{r.blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      {inviteOpen && <InviteModal onClose={() => setInviteOpen(false)} />}
    </div>
  )
}

function InviteModal({ onClose }: { onClose: () => void }) {
  const { data, inviteMember } = useStore()
  const [f, setF] = useState({ name: '', email: '', role: 'Editor' as Role })
  const [error, setError] = useState('')
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!f.name.trim() || !f.email.trim()) return setError('Name and email are required.')
    if (data.members.some((m) => m.email.toLowerCase() === f.email.trim().toLowerCase())) return setError('That email is already a member.')
    inviteMember(f)
    onClose()
  }
  return (
    <Modal title="Invite member" subtitle="In this demo, invited members are added right away." onClose={onClose}
      footer={<><button className={btnSecondary} onClick={onClose}>Cancel</button><button form="invite-form" className={btnPrimary}>Send invite</button></>}>
      <form id="invite-form" onSubmit={submit} className="space-y-3">
        <Field label="Name"><input autoFocus className={inputClass} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email"><input type="email" className={inputClass} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Role">
          <select className={inputClass} value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.id} — {r.blurb}</option>)}
          </select>
        </Field>
        {error && <p role="alert" className="text-xs font-medium text-red-600">{error}</p>}
      </form>
    </Modal>
  )
}
