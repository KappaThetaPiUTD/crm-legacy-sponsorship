// Live mode: reads and writes Rishith's Supabase tables (supabase/migrations on main)
// and converts them into the same DataState the pages use in demo mode.
//
// Fields the database doesn't store yet (industry, tier, extra contacts, assignees,
// deliverables, semester dates…) are kept per workspace in this browser ("extras").
import { db } from '../lib/supabase'
import { TODAY } from '../data/mock'
import type {
  ActivityEntry, Company, Contact, Deliverable, FollowUp, Member, PastGift, Role, Semester, SponsorshipRequest, Stage, Tier,
} from '../data/mock'
import type { DataState } from './context'
import { addDays, initials } from '../lib/format'

// ---- Database rows (from Rishith's src/data/types.ts) ----
export type DbWorkspace = {
  id: string; owner_id: string; name: string; type: string; initials: string; semester: string; goal: number
  legacy_snapshot: { semester: string; stats: { received: number; allTime: number; sponsorCount: number } } | null
}
type DbCompany = { id: string; name: string; initials: string; contact_name: string; email: string; notes: string }
type DbFollowUp = { id: string; company_id: string; task: string; due_date: string | null; due_label: string; tone: 'today' | 'tomorrow' | 'later'; completed: boolean }
type DbStage = 'Prospect' | 'Contacted' | 'In talks' | 'Committed' | 'Received'
type DbSponsorship = { id: string; company_id: string; title: string; stage: DbStage; amount: number; semester: string; updated_at: string }
type DbRenewal = { id: string; company_id: string; gave: number; period: string }
type DbActivity = { id: string; actor_id: string | null; entity: string; entity_id: string; action: string; created_at: string }
type DbMember = { user_id: string; role: string; profiles: { full_name: string } | null }

export type CrmRows = {
  workspace: DbWorkspace; companies: DbCompany[]; followUps: DbFollowUp[]; sponsorships: DbSponsorship[]
  renewals: DbRenewal[]; activity: DbActivity[]; members: DbMember[]
}

async function rows<T>(table: string, workspaceId: string): Promise<T[]> {
  const result: T[] = []
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db().from(table).select('*').eq('workspace_id', workspaceId).order('id').range(offset, offset + 499).returns<T[]>()
    if (error) throw error
    result.push(...data)
    if (data.length < 500) return result
  }
}

// Joins any workspace this account's confirmed email was invited to. Errors are
// ignored so sign-in still works before the invites migration is applied.
async function acceptInvites() {
  try {
    await db().rpc('accept_workspace_invites')
  } catch {
    // Not fatal: the account simply joins nothing new.
  }
}

// Returns null when the account has no workspace yet (onboarding needed).
export async function loadCrm(): Promise<CrmRows | null> {
  await acceptInvites()
  const { data: workspaces, error } = await db().from('workspaces').select('*').order('created_at').limit(1).returns<DbWorkspace[]>()
  if (error) throw error
  const workspace = workspaces[0]
  if (!workspace) return null
  const [companies, followUps, sponsorships, renewals, activityResult, membersResult] = await Promise.all([
    rows<DbCompany>('companies', workspace.id),
    rows<DbFollowUp>('follow_ups', workspace.id),
    rows<DbSponsorship>('sponsorships', workspace.id),
    rows<DbRenewal>('renewals', workspace.id),
    db().from('activity').select('*').eq('workspace_id', workspace.id).order('created_at', { ascending: false }).limit(100).returns<DbActivity[]>(),
    db().from('workspace_members').select('user_id, role, profiles(full_name)').eq('workspace_id', workspace.id).returns<DbMember[]>(),
  ])
  if (activityResult.error) throw activityResult.error
  if (membersResult.error) throw membersResult.error
  return { workspace, companies, followUps, sponsorships, renewals, activity: activityResult.data, members: membersResult.data }
}

export async function createWorkspace(name: string, importExisting: boolean) {
  const { error } = await db().rpc('create_workspace', { p_name: name.trim(), p_import_existing: importExisting })
  if (error) throw error
}

// ---- Email invites (owners only; enforced by row-level security) ----
export type WorkspaceInvite = { id: string; email: string; created_at: string }

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string) {
  return email.length <= 254 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
}

// True when Supabase doesn't have the workspace_invites table yet.
export function isMissingInvitesTable(error: unknown) {
  if (!error || typeof error !== 'object') return false
  const { code, message } = error as { code?: string; message?: string }
  return code === 'PGRST205' || code === '42P01' || (typeof message === 'string' && message.includes('workspace_invites') && /could not find|does not exist/i.test(message))
}

export async function listInvites(workspaceId: string): Promise<WorkspaceInvite[]> {
  const { data, error } = await db().from('workspace_invites').select('id, email, created_at')
    .eq('workspace_id', workspaceId).order('created_at').returns<WorkspaceInvite[]>()
  if (error) throw error
  return data
}

export async function createInvite(workspaceId: string, email: string) {
  const { error } = await db().from('workspace_invites').insert({ workspace_id: workspaceId, email: normalizeEmail(email) })
  if (error?.code === '23505') throw new Error('That email has already been invited.')
  if (error) throw error
}

export async function deleteInvite(id: string) {
  const { error } = await db().from('workspace_invites').delete().eq('id', id)
  if (error) throw error
}

// ---- Browser-side extras ----
export type Extras = {
  companies: Record<string, Partial<Pick<Company, 'industry' | 'website' | 'location' | 'tier' | 'archivedAt'>>>
  primaryContact: Record<string, { title?: string; phone?: string }>
  contacts: Contact[]
  requests: Record<string, { tier?: Tier; ownerId?: string | null }>
  followUps: Record<string, { assigneeId?: string | null; completedOn?: string | null }>
  deliverables: Record<string, Deliverable[]>
  semesterDates: Record<string, { startsOn: string; endsOn: string }>
}

export const emptyExtras = (): Extras => ({
  companies: {}, primaryContact: {}, contacts: [], requests: {}, followUps: {}, deliverables: {}, semesterDates: {},
})

const extrasKey = (workspaceId: string) => `evergreen-live-extras-${workspaceId}`

export function loadExtras(workspaceId: string): Extras {
  try {
    const raw = localStorage.getItem(extrasKey(workspaceId))
    if (raw) return { ...emptyExtras(), ...(JSON.parse(raw) as Partial<Extras>) }
  } catch {
    // Unreadable extras: start empty.
  }
  return emptyExtras()
}

export function saveExtras(workspaceId: string, extras: Extras) {
  try {
    localStorage.setItem(extrasKey(workspaceId), JSON.stringify(extras))
  } catch {
    // Storage blocked: extras last until reload.
  }
}

// ---- Mapping helpers ----
export const toDbStage: Record<Stage, DbStage> = {
  prospect: 'Prospect', contacted: 'Contacted', in_talks: 'In talks', committed: 'Committed', received: 'Received',
}
const fromDbStage = Object.fromEntries(Object.entries(toDbStage).map(([k, v]) => [v, k])) as Record<DbStage, Stage>

export const primaryContactId = (companyId: string) => `primary-${companyId}`

// Typical UT Dallas dates for a semester name like "Fall 2026".
export function datesForSemester(name: string) {
  const match = /(Spring|Summer|Fall)\s+(\d{4})/i.exec(name)
  const year = match ? Number(match[2]) : new Date().getFullYear()
  const term = match ? match[1].toLowerCase() : 'fall'
  if (term === 'spring') return { startsOn: `${year}-01-12`, endsOn: `${year}-05-15` }
  if (term === 'summer') return { startsOn: `${year}-05-26`, endsOn: `${year}-08-07` }
  return { startsOn: `${year}-08-24`, endsOn: `${year}-12-18` }
}

// Old imported follow-ups only have a label ("Due today"); give them a working date.
function dueFromTone(tone: DbFollowUp['tone']) {
  return tone === 'today' ? TODAY : tone === 'tomorrow' ? addDays(TODAY, 1) : addDays(TODAY, 7)
}

const entityLabel: Record<string, string> = {
  companies: 'a company', follow_ups: 'a follow-up', sponsorships: 'a sponsorship request',
  renewals: 'a past gift', partnerships: 'a partnership',
}
const actionLabel: Record<string, string> = { insert: 'added', update: 'updated', delete: 'removed' }

export function toDataState(crm: CrmRows, extras: Extras): DataState {
  const ws = crm.workspace
  const dates = extras.semesterDates[ws.semester] ?? datesForSemester(ws.semester)
  const semester: Semester = { id: ws.semester, name: ws.semester, startsOn: dates.startsOn, endsOn: dates.endsOn, fundraisingGoal: Number(ws.goal) }

  const companies: Company[] = crm.companies.map((c) => ({
    id: c.id, name: c.name, notes: c.notes,
    industry: extras.companies[c.id]?.industry ?? '',
    website: extras.companies[c.id]?.website ?? '',
    location: extras.companies[c.id]?.location ?? '',
    tier: extras.companies[c.id]?.tier ?? 'unknown',
    archivedAt: extras.companies[c.id]?.archivedAt ?? null,
  }))
  const companyIds = new Set(companies.map((c) => c.id))

  const contacts: Contact[] = [
    ...crm.companies.filter((c) => c.contact_name.trim()).map((c) => ({
      id: primaryContactId(c.id), companyId: c.id, name: c.contact_name, email: c.email,
      title: extras.primaryContact[c.id]?.title ?? '', phone: extras.primaryContact[c.id]?.phone ?? '',
      isPrimary: true, isActive: true,
    })),
    ...extras.contacts.filter((c) => companyIds.has(c.companyId)).map((c) => ({ ...c, isPrimary: false })),
  ]

  const requests: SponsorshipRequest[] = crm.sponsorships.map((s) => ({
    id: s.id, companyId: s.company_id, semesterId: s.semester, stage: fromDbStage[s.stage] ?? 'prospect',
    amount: Number(s.amount), purpose: s.title, updatedOn: s.updated_at.slice(0, 10),
    tier: extras.requests[s.id]?.tier ?? 'unknown',
    ownerId: extras.requests[s.id]?.ownerId ?? ws.owner_id,
  }))

  const followUps: FollowUp[] = crm.followUps.map((f) => ({
    id: f.id, companyId: f.company_id, task: f.task, done: f.completed,
    dueOn: f.due_date ?? dueFromTone(f.tone),
    assigneeId: extras.followUps[f.id]?.assigneeId ?? ws.owner_id,
    completedOn: f.completed ? extras.followUps[f.id]?.completedOn ?? TODAY : null,
  }))

  const pastGifts: PastGift[] = crm.renewals.map((r) => ({ companyId: r.company_id, semesterName: r.period, amount: Number(r.gave) }))

  const members: Member[] = crm.members.map((m) => ({
    id: m.user_id, name: m.profiles?.full_name || 'Member', email: '',
    title: m.role === 'owner' ? 'Owner' : 'Member', role: (m.role === 'owner' ? 'Admin' : 'Editor') as Role,
  }))

  const activity: ActivityEntry[] = crm.activity.map((a) => ({
    id: a.id, at: a.created_at, actorId: a.actor_id,
    text: `${actionLabel[a.action] ?? a.action} ${entityLabel[a.entity] ?? a.entity}`,
    companyId: a.entity === 'companies' ? a.entity_id : undefined,
  }))

  const snapshot = ws.legacy_snapshot
  return {
    orgName: ws.name,
    companies, contacts, requests, followUps, pastGifts, members, activity,
    semesters: [semester],
    currentSemesterId: semester.id,
    deliverables: extras.deliverables,
    currentUserId: ws.owner_id,
    history: snapshot
      ? { priorAllTime: snapshot.stats.allTime, priorSponsorCount: snapshot.stats.sponsorCount, lastSemesterName: snapshot.semester, lastSemesterReceived: snapshot.stats.received }
      : { priorAllTime: 0, priorSponsorCount: 0, lastSemesterName: '', lastSemesterReceived: 0 },
  }
}

export const companyInitials = (name: string) => initials(name) || 'CO'
