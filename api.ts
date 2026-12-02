/**
 * API client — the bridge to your backend teammate's server.
 *
 * Nothing calls this yet; the app runs on local sample data (see store.tsx).
 * When the backend is ready:
 *   1. Set VITE_API_URL in a `.env` file, e.g. VITE_API_URL=http://localhost:4000
 *   2. Agree on the endpoints below with your backend teammate (rename as needed).
 *   3. Call these functions inside the actions in store.tsx.
 *
 * Every request sends the auth token and is scoped to one org on the server.
 */
import type { AppData, Company, Contact, FollowUp, Interaction, Partnership, Role, SponsorshipRequest, Stage } from './types';

const BASE = import.meta.env.VITE_API_URL ?? 'http://localhost:4000';

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};

async function http<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`${method} ${path} failed: ${res.status} ${await res.text()}`);
  return res.status === 204 ? (undefined as T) : res.json();
}

export const api = {
  // Org data (one call to load everything on sign-in — simplest for an MVP)
  getOrgData: (orgId: string) => http<AppData>('GET', `/orgs/${orgId}/data`),

  // Org & members
  createOrg: (name: string) => http<{ id: string }>('POST', '/orgs', { name }),
  joinOrg: (code: string) => http<{ orgId: string }>('POST', '/orgs/join', { code }),
  invite: (orgId: string, email: string, role: Role) => http('POST', `/orgs/${orgId}/invites`, { email, role }),
  updateMemberRole: (orgId: string, userId: string, role: Role) => http('PATCH', `/orgs/${orgId}/members/${userId}`, { role }),
  removeMember: (orgId: string, userId: string) => http('DELETE', `/orgs/${orgId}/members/${userId}`),
  transferAdmin: (orgId: string, toUserId: string) => http('POST', `/orgs/${orgId}/transfer`, { toUserId }),

  // Companies & contacts
  createCompany: (orgId: string, c: Partial<Company>) => http<Company>('POST', `/orgs/${orgId}/companies`, c),
  updateCompany: (orgId: string, id: string, c: Partial<Company>) => http<Company>('PATCH', `/orgs/${orgId}/companies/${id}`, c),
  saveContact: (orgId: string, c: Partial<Contact>) =>
    c.id ? http<Contact>('PATCH', `/orgs/${orgId}/contacts/${c.id}`, c) : http<Contact>('POST', `/orgs/${orgId}/contacts`, c),

  // Pipeline
  saveRequest: (orgId: string, r: Partial<SponsorshipRequest>) =>
    r.id ? http<SponsorshipRequest>('PATCH', `/orgs/${orgId}/requests/${r.id}`, r) : http<SponsorshipRequest>('POST', `/orgs/${orgId}/requests`, r),
  moveRequest: (orgId: string, id: string, stage: Stage) => http<SponsorshipRequest>('PATCH', `/orgs/${orgId}/requests/${id}`, { stage }),
  savePartnership: (orgId: string, p: Partial<Partnership>) =>
    p.id ? http<Partnership>('PATCH', `/orgs/${orgId}/partnerships/${p.id}`, p) : http<Partnership>('POST', `/orgs/${orgId}/partnerships`, p),

  // Interactions & follow-ups
  addInteraction: (orgId: string, i: Partial<Interaction>) => http<Interaction>('POST', `/orgs/${orgId}/interactions`, i),
  saveFollowUp: (orgId: string, f: Partial<FollowUp>) =>
    f.id ? http<FollowUp>('PATCH', `/orgs/${orgId}/followups/${f.id}`, f) : http<FollowUp>('POST', `/orgs/${orgId}/followups`, f),

  // AI (runs on the server — API keys never reach the browser)
  draftEmail: (orgId: string, companyId: string, kind: 'first_ask' | 'follow_up' | 'renewal' | 'thank_you') =>
    http<{ subject: string; body: string }>('POST', `/orgs/${orgId}/ai/draft-email`, { companyId, kind }),
  extractFromNotes: (orgId: string, text: string) =>
    http<{ companyId?: string; contactName?: string; amount?: number; summary: string; nextStep?: string; followUpDate?: string }>(
      'POST',
      `/orgs/${orgId}/ai/extract`,
      { text },
    ),
  handoffSummary: (orgId: string) => http<{ markdown: string }>('POST', `/orgs/${orgId}/ai/handoff-summary`),
};
