import { createContext, useContext } from 'react'
import { TODAY, defaultDeliverables } from '../data/mock'
import type {
  ActivityEntry, Company, Contact, Deliverable, FollowUp, Member, PastGift,
  Role, Semester, SponsorshipRequest, Stage, Tier,
} from '../data/mock'
import { addDays, daysBetween, stages } from '../lib/format'

export type DraftKind = 'first_ask' | 'follow_up' | 'renewal' | 'thank_you'

export type DataState = {
  orgName: string
  companies: Company[]
  contacts: Contact[]
  semesters: Semester[]
  currentSemesterId: string
  requests: SponsorshipRequest[]
  followUps: FollowUp[]
  members: Member[]
  deliverables: Record<string, Deliverable[]>
  activity: ActivityEntry[]
  pastGifts: PastGift[]
  currentUserId: string
  // Totals from before the current semester that aren't stored as records.
  history: { priorAllTime: number; priorSponsorCount: number; lastSemesterName: string; lastSemesterReceived: number }
}

export type NewCompany = {
  name: string
  industry: string
  website: string
  location: string
  tier: Tier
  contactName: string
  contactTitle: string
  contactEmail: string
  askAmount: number
  purpose: string
}

export type Stats = ReturnType<typeof computeStats>

export type StoreValue = {
  data: DataState
  stats: Stats
  currentUser: Member
  semester: Semester
  // True when signed in with a real account: changes are saved to Supabase.
  live: boolean
  // The Supabase workspace id in live mode; undefined in demo mode.
  workspaceId?: string
  syncError: string
  clearSyncError: () => void
  // UI
  addCompanyOpen: boolean
  setAddCompanyOpen: (open: boolean) => void
  draft: { companyId: string | null; kind: DraftKind } | null
  openDraft: (companyId: string | null, kind?: DraftKind) => void
  closeDraft: () => void
  // Actions
  addCompany: (c: NewCompany) => Promise<string>
  updateCompany: (id: string, patch: Partial<Company>) => void
  setArchived: (id: string, archived: boolean) => void
  addContact: (c: Omit<Contact, 'id'>) => void
  setPrimaryContact: (contactId: string) => void
  toggleContactActive: (contactId: string) => void
  addRequest: (r: { companyId: string; amount: number; purpose: string; tier: Tier; stage: Stage }) => void
  moveRequest: (id: string, stage: Stage) => void
  updateRequest: (id: string, patch: Partial<SponsorshipRequest>) => void
  addFollowUp: (f: { companyId: string; task: string; dueOn: string; assigneeId: string | null }) => void
  updateFollowUp: (id: string, patch: Partial<Pick<FollowUp, 'task' | 'dueOn' | 'assigneeId' | 'companyId'>>) => void
  deleteFollowUp: (id: string) => void
  updateContact: (id: string, patch: Partial<Omit<Contact, 'id' | 'companyId'>>) => void
  setSemesterDates: (startsOn: string, endsOn: string) => void
  toggleFollowUp: (id: string) => void
  toggleDeliverable: (requestId: string, deliverableId: string) => void
  inviteMember: (m: { name: string; email: string; role: Role }) => void
  setMemberRole: (id: string, role: Role) => void
  setGoal: (goal: number) => void
  setOrgName: (name: string) => void
  setSemesterName: (name: string) => void
  logActivity: (text: string, companyId?: string) => void
  resetDemo: () => void
}

export const StoreContext = createContext<StoreValue | null>(null)

export function useStore() {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>')
  return ctx
}

export function deliverablesFor(data: DataState, requestId: string): Deliverable[] {
  return data.deliverables[requestId] ?? defaultDeliverables.map((label, i) => ({ id: `d${i + 1}`, label, done: false }))
}

// All dashboard numbers are derived here; nothing is stored as a total.
export function computeStats(data: DataState) {
  const semester = data.semesters.find((s) => s.id === data.currentSemesterId) ?? data.semesters[0]
  const activeCompanyIds = new Set(data.companies.filter((c) => !c.archivedAt).map((c) => c.id))
  const reqs = data.requests.filter((r) => r.semesterId === semester.id && activeCompanyIds.has(r.companyId))

  const sumStage = (stage: Stage) => reqs.filter((r) => r.stage === stage).reduce((s, r) => s + r.amount, 0)
  const received = sumStage('received')
  const awaiting = sumStage('committed')
  const committed = received + awaiting
  const goal = semester.fundraisingGoal
  const gap = Math.max(goal - received - awaiting, 0)

  const receivedCount = reqs.filter((r) => r.stage === 'received').length
  const history = data.history
  const receivedChange = history.lastSemesterReceived
    ? ((received - history.lastSemesterReceived) / history.lastSemesterReceived) * 100
    : 0

  const pipeline = stages.map((s) => {
    const inStage = reqs.filter((r) => r.stage === s.id)
    return { ...s, count: inStage.length, amount: inStage.reduce((sum, r) => sum + r.amount, 0) }
  })

  const movedThisWeek = reqs.filter((r) => {
    const d = daysBetween(r.updatedOn, TODAY)
    return d >= 0 && d < 7
  }).length

  // Pace: money secured (received + committed) per day so far this semester.
  const elapsed = Math.max(daysBetween(semester.startsOn, TODAY), 1)
  const pace = committed / elapsed
  const daysToGoal = gap === 0 ? 0 : pace > 0 ? Math.ceil(gap / pace) : Infinity
  const projectedOn = Number.isFinite(daysToGoal) ? addDays(TODAY, daysToGoal) : null
  const onTrack = gap === 0 || (projectedOn !== null && projectedOn <= semester.endsOn)

  const requestCompanyIds = new Set(reqs.map((r) => r.companyId))
  const renewals = data.companies
    .filter((c) => !c.archivedAt && !requestCompanyIds.has(c.id))
    .map((c) => {
      const gifts = data.pastGifts.filter((g) => g.companyId === c.id)
      return gifts.length ? { company: c, lastGift: gifts[gifts.length - 1] } : null
    })
    .filter((x): x is { company: Company; lastGift: PastGift } => x !== null)

  return {
    semester,
    history,
    requests: reqs,
    received,
    awaiting,
    committed,
    goal,
    gap,
    receivedChange,
    activeRequests: reqs.length,
    movedThisWeek,
    allTime: history.priorAllTime + received,
    sponsorCount: history.priorSponsorCount + receivedCount,
    pipeline,
    potential: pipeline.reduce((s, p) => s + p.amount, 0),
    onTrack,
    projectedOn,
    renewals,
    partnerships: reqs.filter((r) => r.stage === 'received'),
  }
}
