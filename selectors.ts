// Pure functions that compute numbers for the UI from raw data.
// When the backend is ready, some of these (e.g. dashboard totals) could become API endpoints instead.
import type { AppData, Company, Stage } from './types';
import { ACTIVE_STAGES, semesterOf } from './format';

export function committedValue(r: { stage: Stage; committedAmount?: number; askAmount: number }) {
  return r.stage === 'committed' || r.stage === 'received' ? r.committedAmount ?? r.askAmount : 0;
}

export function dashboardTotals(data: AppData, semester = semesterOf()) {
  const thisSem = data.requests.filter((r) => r.semester === semester);
  const received = thisSem.filter((r) => r.stage === 'received').reduce((s, r) => s + (r.receivedAmount ?? 0), 0);
  const committed = thisSem.reduce((s, r) => s + committedValue(r), 0);
  const awaiting = thisSem.filter((r) => r.stage === 'committed').reduce((s, r) => s + committedValue(r), 0);
  const activeRequests = thisSem.filter((r) => ['prospect', 'contacted', 'in_talks', 'committed'].includes(r.stage)).length;

  const allReceived = data.requests.filter((r) => r.stage === 'received');
  const allTime = allReceived.reduce((s, r) => s + (r.receivedAmount ?? 0), 0);
  const sponsorCount = new Set(allReceived.map((r) => r.companyId)).size;

  const weekAgo = Date.now() - 7 * 86400000;
  const movedThisWeek = thisSem.filter((r) => new Date(r.updatedAt).getTime() > weekAgo && r.stage !== 'prospect').length;

  const goal = data.org?.goals[semester] ?? 0;

  return { received, committed, awaiting, activeRequests, allTime, sponsorCount, movedThisWeek, goal };
}

export function receivedInSemester(data: AppData, semester: string) {
  return data.requests.filter((r) => r.semester === semester && r.stage === 'received').reduce((s, r) => s + (r.receivedAmount ?? 0), 0);
}

export function pipelineByStage(data: AppData, semester = semesterOf()) {
  const thisSem = data.requests.filter((r) => r.semester === semester);
  return ACTIVE_STAGES.map((stage) => {
    const rs = thisSem.filter((r) => r.stage === stage);
    return { stage, count: rs.length, amount: rs.reduce((s, r) => s + (stage === 'received' ? r.receivedAmount ?? 0 : stage === 'committed' ? committedValue(r) : r.askAmount), 0) };
  });
}

export function totalGiven(data: AppData, companyId: string) {
  return data.requests.filter((r) => r.companyId === companyId && r.stage === 'received').reduce((s, r) => s + (r.receivedAmount ?? 0), 0);
}

export function lastContact(data: AppData, companyId: string): string | undefined {
  return data.interactions
    .filter((i) => i.companyId === companyId)
    .map((i) => i.date)
    .sort()
    .pop();
}

/** Status shown on the Companies table: current-semester stage, else "Past sponsor", else "New". */
export function companyStatus(data: AppData, companyId: string): { label: string; stage?: Stage } {
  const cur = semesterOf();
  const current = data.requests
    .filter((r) => r.companyId === companyId && r.semester === cur)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
  if (current) return { label: '', stage: current.stage };
  if (totalGiven(data, companyId) > 0) return { label: 'Past sponsor' };
  return { label: 'New' };
}

/** Past sponsors with no request or interaction this semester. */
export function renewalCandidates(data: AppData) {
  const cur = semesterOf();
  const curStart = new Date(new Date().getFullYear(), new Date().getMonth() < 6 ? 0 : 6, 1).getTime();
  const result: { company: Company; lastAmount: number; lastSemester: string }[] = [];
  for (const company of data.companies) {
    if (company.archived) continue;
    const past = data.requests
      .filter((r) => r.companyId === company.id && r.stage === 'received' && r.semester !== cur)
      .sort((a, b) => (b.receivedDate ?? '').localeCompare(a.receivedDate ?? ''));
    if (past.length === 0) continue;
    const hasRequestNow = data.requests.some((r) => r.companyId === company.id && r.semester === cur);
    const contactedNow = data.interactions.some((i) => i.companyId === company.id && new Date(i.date).getTime() >= curStart);
    if (hasRequestNow || contactedNow) continue;
    result.push({ company, lastAmount: past[0].receivedAmount ?? 0, lastSemester: past[0].semester });
  }
  return result.sort((a, b) => b.lastAmount - a.lastAmount);
}

export function topSponsors(data: AppData, limit = 5) {
  return data.companies
    .map((c) => ({ company: c, total: totalGiven(data, c.id) }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total)
    .slice(0, limit);
}

export function memberName(data: AppData, userId: string) {
  return data.members.find((m) => m.userId === userId)?.name ?? 'Former member';
}
