import { db } from '../lib/supabase'
import type { Activity, Company, CrmData, FollowUp, Member, Partnership, Renewal, Sponsorship, Workspace } from './types'

async function rows<T>(table: string, workspaceId: string): Promise<T[]> {
  const result: T[] = []
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db().from(table).select('*').eq('workspace_id', workspaceId).order('id').range(offset, offset + 499).returns<T[]>()
    if (error) throw error
    result.push(...data)
    if (data.length < 500) return result
  }
}

export async function loadCrm(): Promise<CrmData | null> {
  const { data: workspaces, error } = await db().from('workspaces').select('*').order('created_at').limit(1).returns<Workspace[]>()
  if (error) throw error
  const workspace = workspaces[0]
  if (!workspace) return null
  const [companies, followUps, sponsorships, renewals, partnerships, activityResult, membersResult] = await Promise.all([
    rows<Company>('companies', workspace.id), rows<FollowUp>('follow_ups', workspace.id),
    rows<Sponsorship>('sponsorships', workspace.id), rows<Renewal>('renewals', workspace.id), rows<Partnership>('partnerships', workspace.id),
    db().from('activity').select('*').eq('workspace_id', workspace.id).order('created_at', { ascending: false }).limit(100).returns<Activity[]>(),
    db().from('workspace_members').select('user_id, role, profiles(full_name)').eq('workspace_id', workspace.id).returns<Member[]>(),
  ])
  if (activityResult.error) throw activityResult.error
  if (membersResult.error) throw membersResult.error
  return { workspace, companies, followUps, sponsorships, renewals, partnerships, activity: activityResult.data, members: membersResult.data }
}
