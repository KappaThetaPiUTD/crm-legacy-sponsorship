import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { CompanyInsert, FollowUpInsert, SponsorshipRequestInsert, PipelineStage, Member, FollowUpUpdate } from '../src/types'

// @ts-expect-error A company requires a name and workspace.
const missingCompanyName: CompanyInsert = {}
// @ts-expect-error A follow-up requires company and workspace IDs.
const missingTaskFields: FollowUpInsert = { task: 'Follow up' }
// @ts-expect-error A request must belong to a semester.
const missingSemester: SponsorshipRequestInsert = { company_id: 'id', workspace_id: 'workspace' }
// @ts-expect-error Free-text pipeline stages are not valid.
const typo: PipelineStage = 'in-talk'
// @ts-expect-error Global profiles do not carry workspace roles.
const profileRole: Member = { id: 'id', full_name: 'Member', role: 'admin' }
// @ts-expect-error Updates cannot transfer records into another workspace.
const transfer: FollowUpUpdate = { workspace_id: 'other' }
void [missingCompanyName, missingTaskFields, missingSemester, typo, profileRole, transfer]

test('shared contract preserves current task fields and scoped request values', () => {
  const valid: SponsorshipRequestInsert = { workspace_id: 'workspace', company_id: 'company', semester_id: 'semester', stage: 'in_talks', amount: 2500 }
  const task: FollowUpInsert = { workspace_id: 'workspace', company_id: 'company', task: 'Call', due_label: 'Original date unknown', completed: false }
  assert.equal(valid.stage, 'in_talks')
  assert.equal(task.completed, false)
})
