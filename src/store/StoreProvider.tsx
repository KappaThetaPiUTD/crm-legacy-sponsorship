import { useCallback, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import * as mock from '../data/mock'
import type { Company, Contact, Role, SponsorshipRequest, Stage } from '../data/mock'
import { StoreContext, computeStats, deliverablesFor } from './context'
import type { DataState, DraftKind, NewCompany, StoreValue } from './context'
import { TODAY } from '../data/mock'
import { fmtDate, nowIso, stageMeta, usd } from '../lib/format'

const STORAGE_KEY = 'evergreen-demo-v3'

const seed = (): DataState => ({
  orgName: mock.org.name,
  companies: mock.companies,
  contacts: mock.contacts,
  semesters: mock.semesters,
  currentSemesterId: mock.currentSemesterId,
  requests: mock.requests,
  followUps: mock.followUps,
  members: mock.members,
  deliverables: mock.deliverables,
  activity: mock.activity,
  pastGifts: mock.pastGifts,
  currentUserId: mock.currentUserId,
  history: mock.history,
})

function load(): DataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return { ...seed(), ...(JSON.parse(raw) as Partial<DataState>) }
  } catch {
    // Ignore unreadable saved data and start from the sample data.
  }
  return seed()
}

const newId = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

// Demo mode: sample data saved in this browser.
export default function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<DataState>(load)
  const [addCompanyOpen, setAddCompanyOpen] = useState(false)
  const [draft, setDraft] = useState<{ companyId: string | null; kind: DraftKind } | null>(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    } catch {
      // Storage can be full or blocked; the app keeps working in memory.
    }
  }, [data])

  const currentUser = data.members.find((m) => m.id === data.currentUserId) ?? data.members[0]
  const stats = useMemo(() => computeStats(data), [data])

  const companyName = useCallback(
    (d: DataState, id: string) => d.companies.find((c) => c.id === id)?.name ?? 'a company',
    [],
  )

  // Applies a change and records it in the activity log in one step.
  const commit = useCallback(
    (change: (d: DataState) => DataState, text?: (d: DataState) => string, companyId?: string) => {
      setData((d) => {
        const next = change(d)
        if (!text) return next
        const entry = { id: newId('a'), at: nowIso(), actorId: mock.currentUserId, text: text(d), companyId }
        return { ...next, activity: [entry, ...next.activity] }
      })
    },
    [],
  )

  const value: StoreValue = {
    data,
    stats,
    currentUser,
    semester: stats.semester,
    live: false,
    syncError: '',
    clearSyncError: () => {},
    addCompanyOpen,
    setAddCompanyOpen,
    draft,
    openDraft: (companyId, kind = 'first_ask') => setDraft({ companyId, kind }),
    closeDraft: () => setDraft(null),

    addCompany: async (c: NewCompany) => {
      const id = newId('c')
      const company: Company = {
        id, name: c.name.trim(), industry: c.industry.trim(), website: c.website.trim(),
        location: c.location.trim(), tier: c.tier, notes: '', archivedAt: null,
      }
      commit((d) => {
        const contacts: Contact[] = c.contactName.trim()
          ? [...d.contacts, {
              id: newId('p'), companyId: id, name: c.contactName.trim(), title: c.contactTitle.trim(),
              email: c.contactEmail.trim(), phone: '', isPrimary: true, isActive: true,
            }]
          : d.contacts
        const requests: SponsorshipRequest[] = c.askAmount > 0
          ? [...d.requests, {
              id: newId('r'), companyId: id, semesterId: d.currentSemesterId, ownerId: mock.currentUserId,
              stage: 'prospect', amount: c.askAmount, tier: c.tier, purpose: c.purpose.trim() || 'General sponsorship',
              updatedOn: TODAY,
            }]
          : d.requests
        return { ...d, companies: [company, ...d.companies], contacts, requests }
      }, () => `added ${company.name}${c.askAmount > 0 ? ` as a ${usd(c.askAmount)} prospect` : ''}`, id)
      return id
    },

    updateCompany: (id, patch) =>
      commit(
        (d) => ({ ...d, companies: d.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)) }),
        // Notes save on every blur, so only log real detail changes.
        Object.keys(patch).some((k) => k !== 'notes') ? (d) => `updated details for ${companyName(d, id)}` : undefined,
        id,
      ),

    setArchived: (id, archived) =>
      commit(
        (d) => ({ ...d, companies: d.companies.map((c) => (c.id === id ? { ...c, archivedAt: archived ? TODAY : null } : c)) }),
        (d) => `${archived ? 'archived' : 'restored'} ${companyName(d, id)}`,
        id,
      ),

    addContact: (contact) =>
      commit(
        (d) => {
          const isFirst = !d.contacts.some((x) => x.companyId === contact.companyId && x.isActive)
          const contacts = d.contacts.map((x) =>
            x.companyId === contact.companyId && contact.isPrimary ? { ...x, isPrimary: false } : x)
          return { ...d, contacts: [...contacts, { ...contact, id: newId('p'), isPrimary: contact.isPrimary || isFirst }] }
        },
        (d) => `added ${contact.name} as a contact at ${companyName(d, contact.companyId)}`,
        contact.companyId,
      ),

    setPrimaryContact: (contactId) =>
      commit((d) => {
        const target = d.contacts.find((x) => x.id === contactId)
        if (!target) return d
        return {
          ...d,
          contacts: d.contacts.map((x) =>
            x.companyId === target.companyId ? { ...x, isPrimary: x.id === contactId, isActive: x.id === contactId ? true : x.isActive } : x),
        }
      }),

    toggleContactActive: (contactId) =>
      commit((d) => ({
        ...d,
        contacts: d.contacts.map((x) => (x.id === contactId ? { ...x, isActive: !x.isActive, isPrimary: x.isActive ? false : x.isPrimary } : x)),
      })),

    addRequest: (r) =>
      commit(
        (d) => ({
          ...d,
          requests: [...d.requests, {
            id: newId('r'), companyId: r.companyId, semesterId: d.currentSemesterId, ownerId: mock.currentUserId,
            stage: r.stage, amount: r.amount, tier: r.tier, purpose: r.purpose.trim() || 'General sponsorship', updatedOn: TODAY,
          }],
        }),
        (d) => `created a ${usd(r.amount)} request for ${companyName(d, r.companyId)}`,
        r.companyId,
      ),

    moveRequest: (id, stage: Stage) => {
      const current = data.requests.find((r) => r.id === id)
      if (!current || current.stage === stage) return
      commit(
        (d) => ({ ...d, requests: d.requests.map((r) => (r.id === id ? { ...r, stage, updatedOn: TODAY } : r)) }),
        (d) => stage === 'received'
          ? `marked ${usd(current.amount)} from ${companyName(d, current.companyId)} as received`
          : `moved ${companyName(d, current.companyId)} to ${stageMeta(stage).label}`,
        current.companyId,
      )
    },

    updateRequest: (id, patch) => {
      const current = data.requests.find((r) => r.id === id)
      if (!current) return
      commit(
        (d) => ({ ...d, requests: d.requests.map((r) => (r.id === id ? { ...r, ...patch, updatedOn: TODAY } : r)) }),
        (d) => patch.amount !== undefined && patch.amount !== current.amount
          ? `changed the ${companyName(d, current.companyId)} ask from ${usd(current.amount)} to ${usd(patch.amount)}`
          : `updated the ${companyName(d, current.companyId)} request`,
        current.companyId,
      )
    },

    addFollowUp: (f) =>
      commit(
        (d) => ({ ...d, followUps: [...d.followUps, { id: newId('f'), ...f, task: f.task.trim(), done: false, completedOn: null }] }),
        (d) => `added a follow-up for ${companyName(d, f.companyId)}: “${f.task.trim()}”`,
        f.companyId,
      ),

    updateFollowUp: (id, patch) => {
      const f = data.followUps.find((x) => x.id === id)
      if (!f) return
      commit(
        (d) => ({ ...d, followUps: d.followUps.map((x) => (x.id === id ? { ...x, ...patch, task: (patch.task ?? x.task).trim() } : x)) }),
        () => patch.dueOn && patch.dueOn !== f.dueOn
          ? `moved “${(patch.task ?? f.task).trim()}” to ${fmtDate(patch.dueOn, { weekday: 'short', month: 'short', day: 'numeric' })}`
          : `updated “${(patch.task ?? f.task).trim()}”`,
        patch.companyId ?? f.companyId,
      )
    },

    deleteFollowUp: (id) => {
      const f = data.followUps.find((x) => x.id === id)
      if (!f) return
      commit((d) => ({ ...d, followUps: d.followUps.filter((x) => x.id !== id) }), () => `removed the follow-up “${f.task}”`, f.companyId)
    },

    updateContact: (id, patch) =>
      commit((d) => {
        const target = d.contacts.find((x) => x.id === id)
        if (!target) return d
        return {
          ...d,
          contacts: d.contacts.map((x) => {
            if (x.id === id) return { ...x, ...patch }
            // Only one primary contact per company.
            if (patch.isPrimary && x.companyId === target.companyId) return { ...x, isPrimary: false }
            return x
          }),
        }
      }),

    setSemesterDates: (startsOn, endsOn) =>
      commit(
        (d) => ({ ...d, semesters: d.semesters.map((s) => (s.id === d.currentSemesterId ? { ...s, startsOn, endsOn } : s)) }),
        (d) => `changed the ${d.semesters.find((s) => s.id === d.currentSemesterId)?.name ?? ''} dates to ${fmtDate(startsOn)} – ${fmtDate(endsOn, { month: 'short', day: 'numeric', year: 'numeric' })}`,
      ),

    toggleFollowUp: (id) => {
      const f = data.followUps.find((x) => x.id === id)
      if (!f) return
      const done = !f.done
      commit(
        (d) => ({
          ...d,
          // Keeps done and completedOn in sync, like the database trigger does.
          followUps: d.followUps.map((x) => (x.id === id ? { ...x, done, completedOn: done ? x.completedOn ?? TODAY : null } : x)),
        }),
        () => `${done ? 'completed' : 'reopened'} “${f.task}”`,
        f.companyId,
      )
    },

    toggleDeliverable: (requestId, deliverableId) =>
      commit((d) => ({
        ...d,
        deliverables: {
          ...d.deliverables,
          [requestId]: deliverablesFor(d, requestId).map((x) => (x.id === deliverableId ? { ...x, done: !x.done } : x)),
        },
      })),

    inviteMember: (m) =>
      commit(
        (d) => ({ ...d, members: [...d.members, { id: newId('m'), name: m.name.trim(), email: m.email.trim(), title: 'Member', role: m.role }] }),
        () => `invited ${m.name.trim()} as ${m.role}`,
      ),

    setMemberRole: (id, role: Role) =>
      commit(
        (d) => ({ ...d, members: d.members.map((m) => (m.id === id ? { ...m, role } : m)) }),
        (d) => `changed ${d.members.find((m) => m.id === id)?.name ?? 'a member'}’s role to ${role}`,
      ),

    setGoal: (goal) =>
      commit(
        (d) => ({ ...d, semesters: d.semesters.map((s) => (s.id === d.currentSemesterId ? { ...s, fundraisingGoal: goal } : s)) }),
        (d) => `set the ${d.semesters.find((s) => s.id === d.currentSemesterId)?.name ?? ''} goal to ${usd(goal)}`,
      ),

    setOrgName: (name) => commit((d) => ({ ...d, orgName: name })),

    setSemesterName: (name) =>
      commit((d) => ({ ...d, semesters: d.semesters.map((s) => (s.id === d.currentSemesterId ? { ...s, name: name.trim() } : s)) })),

    logActivity: (text, companyId) => commit((d) => d, () => text, companyId),

    resetDemo: () => {
      try {
        localStorage.removeItem(STORAGE_KEY)
      } catch {
        // Nothing saved to clear.
      }
      setData(seed())
    },
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}
