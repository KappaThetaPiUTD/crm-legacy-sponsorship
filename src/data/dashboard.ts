import type { CrmData } from './types'
import { stages } from './types.ts'

const colors = ['#64748b', '#2563eb', '#d97706', '#7c3aed', '#16a34a']
export function dashboardData(data: CrmData) {
  const legacy = data.workspace.legacy_snapshot
  // Imported aggregates belong to their original semester, not every future semester.
  const inImportedSemester = data.workspace.semester === legacy?.semester
  const baseline = inImportedSemester ? legacy?.stats : undefined
  const current = data.sponsorships.filter((s) => s.semester === data.workspace.semester)
  const sum = (stage: string) => current.filter((s) => s.stage === stage).reduce((total, s) => total + Number(s.amount), 0)
  const received = (baseline?.received ?? 0) + sum('Received')
  const awaiting = (baseline?.awaiting ?? 0) + sum('Committed')
  return {
    semester: data.workspace.semester,
    org: data.workspace,
    stats: {
      received, awaiting, committed: received + awaiting, goal: Number(data.workspace.goal),
      activeRequests: (baseline?.activeRequests ?? 0) + current.filter((s) => s.stage !== 'Received').length,
      allTime: (legacy?.stats.allTime ?? 0) + data.sponsorships.filter((s) => s.stage === 'Received').reduce((total, s) => total + Number(s.amount), 0),
    },
    pipeline: stages.map((stage, index) => {
      const imported = inImportedSemester ? legacy?.pipeline.find((s) => s.stage === stage) : undefined
      return { stage, color: colors[index], count: (imported?.count ?? 0) + current.filter((s) => s.stage === stage).length, amount: (imported?.amount ?? 0) + sum(stage) }
    }),
    followUps: data.followUps.map((f) => ({ ...f, company: data.companies.find((c) => c.id === f.company_id)?.name ?? 'Company', initials: data.companies.find((c) => c.id === f.company_id)?.initials ?? '', due: f.due_date ?? f.due_label })),
    renewals: data.renewals.map((r) => ({ ...r, company: data.companies.find((c) => c.id === r.company_id)?.name ?? 'Company', initials: data.companies.find((c) => c.id === r.company_id)?.initials ?? '', email: data.companies.find((c) => c.id === r.company_id)?.email ?? '', when: r.period })),
  }
}
