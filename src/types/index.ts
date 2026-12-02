/** Shared schema contract for the workspace-based CRM plus the new model tables.
 * Existing src/data types remain compatible. Apply both migrations in order.
 */
export const PIPELINE_STAGES = ['prospect', 'contacted', 'in_talks', 'committed', 'received'] as const
export type PipelineStage = typeof PIPELINE_STAGES[number]
export const STAGE_LABELS: Record<PipelineStage, string> = {
  prospect: 'Prospect', contacted: 'Contacted', in_talks: 'In talks',
  committed: 'Committed', received: 'Received',
}
export const SPONSOR_TIERS = ['unknown', 'bronze', 'silver', 'gold', 'partner'] as const
export type SponsorTier = typeof SPONSOR_TIERS[number]
export type MemberRole = 'owner' | 'member'
export type UUID = string
/** YYYY-MM-DD, without a time zone. */
export type DateOnly = string
/** ISO 8601 timestamp. */
export type Timestamp = string
interface Timestamps { created_at: Timestamp; updated_at: Timestamp }
/** Profile row. Roles belong to workspace_members, never to the global profile. */
export interface Member { id: UUID; full_name: string }
export interface WorkspaceMember { workspace_id: UUID; user_id: UUID; role: MemberRole }
export interface Company extends Timestamps {
  id: UUID
  workspace_id: UUID
  name: string
  initials: string
  contact_name: string
  email: string
  notes: string
  industry: string | null
  website: string | null
  archived_at: Timestamp | null
  contact_phone: string | null
}
export interface Contact extends Timestamps {
  id: UUID
  workspace_id: UUID
  company_id: UUID
  name: string
  title: string | null
  email: string | null
  phone: string | null
  notes: string
}
export interface Semester extends Timestamps {
  id: UUID
  workspace_id: UUID
  name: string
  starts_on: DateOnly
  ends_on: DateOnly
  /** USD, two decimal places. */
  fundraising_goal: number
}
export interface SponsorshipRequest extends Timestamps {
  id: UUID
  workspace_id: UUID
  company_id: UUID
  semester_id: UUID
  owner_id: UUID | null
  stage: PipelineStage
  /** USD, two decimal places; zero means amount not yet known. */
  amount: number
  tier: SponsorTier
  notes: string
}
export interface FollowUp extends Timestamps {
  id: UUID
  workspace_id: UUID
  company_id: UUID
  assignee_id: UUID | null
  task: string
  due_date: DateOnly | null
  due_label: string
  tone: 'today' | 'tomorrow' | 'later'
  completed: boolean
  /** Database-managed. Historical completed tasks may have an unknown time. */
  completed_at: Timestamp | null
}
type NewRow<T, Required extends keyof T, Managed extends keyof T = never> =
  Pick<T, Required> & Partial<Omit<T, Required | Managed>>
type Managed = 'id' | 'created_at' | 'updated_at'
export type CompanyInsert = NewRow<Company, 'workspace_id' | 'name', Managed>
export type ContactInsert = NewRow<Contact, 'workspace_id' | 'company_id' | 'name', Managed>
export type SemesterInsert = NewRow<Semester, 'workspace_id' | 'name' | 'starts_on' | 'ends_on', Managed>
export type SponsorshipRequestInsert = NewRow<SponsorshipRequest, 'workspace_id' | 'company_id' | 'semester_id', Managed>
export type FollowUpInsert = NewRow<FollowUp, 'workspace_id' | 'company_id' | 'task', Managed | 'completed_at'>
export type CompanyUpdate = Partial<Omit<CompanyInsert, 'workspace_id'>>
export type ContactUpdate = Partial<Omit<ContactInsert, 'workspace_id'>>
export type SemesterUpdate = Partial<Omit<SemesterInsert, 'workspace_id'>>
export type SponsorshipRequestUpdate = Partial<Omit<SponsorshipRequestInsert, 'workspace_id'>>
export type FollowUpUpdate = Partial<Omit<FollowUpInsert, 'workspace_id'>>
export type { Database } from './database'
