export type Workspace = {
  id: string; owner_id: string; name: string; type: string; initials: string
  semester: string; goal: number; legacy_snapshot: LegacySnapshot | null
}
export type LegacySnapshot = {
  semester: string
  stats: { received: number; receivedChange: number; committed: number; awaiting: number; activeRequests: number; movedThisWeek: number; allTime: number; sponsorCount: number; goal: number }
  pipeline: { stage: string; count: number; amount: number; color: string }[]
  navCounts: { pipeline: number; partnerships: number; followUps: number }
  renewalTotal: number
}
export type Company = { id: string; workspace_id: string; name: string; initials: string; contact_name: string; email: string; notes: string }
export type FollowUp = { id: string; workspace_id: string; company_id: string; task: string; due_date: string | null; due_label: string; tone: 'today' | 'tomorrow' | 'later'; completed: boolean }
export const stages = ['Prospect', 'Contacted', 'In talks', 'Committed', 'Received'] as const
export type Sponsorship = { id: string; workspace_id: string; company_id: string; title: string; stage: typeof stages[number]; amount: number; semester: string; updated_at: string }
export type Renewal = { id: string; company_id: string; gave: number; period: string }
export type Partnership = { id: string; workspace_id: string; company_id: string; title: string; notes: string }
export type Activity = { id: string; entity: string; action: string; created_at: string }
export type Member = { user_id: string; role: string; profiles: { full_name: string } }
export type CrmData = {
  workspace: Workspace; companies: Company[]; followUps: FollowUp[]; sponsorships: Sponsorship[]
  renewals: Renewal[]; partnerships: Partnership[]; activity: Activity[]; members: Member[]
}
