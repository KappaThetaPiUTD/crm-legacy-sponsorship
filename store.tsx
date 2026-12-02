/**
 * App state + every action that changes data.
 *
 * RIGHT NOW: everything is stored in the browser (localStorage) so the frontend works
 * without a backend. HOW TO CONNECT THE BACKEND LATER:
 *   1. Load data from the API on sign-in instead of localStorage (see `loadData`).
 *   2. Inside each action below, call the matching API endpoint (see src/lib/api.ts)
 *      and update local state with the server's response.
 * Pages only ever call `useStore()`, so no page code needs to change.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  AppData,
  Company,
  Contact,
  FollowUp,
  Interaction,
  Member,
  Partnership,
  Role,
  SponsorshipRequest,
  Stage,
} from './types';
import { buildSeed, DEMO_USER_ID, emptyData } from '../data/seed';
import { money, stageInfo, uid } from './format';

const DATA_KEY = 'evergreen:data:v1';
const SESSION_KEY = 'evergreen:session:v1';

export interface Session {
  userId: string;
  name: string;
  email: string;
  /** Dev-only: preview the app as another role without switching accounts. */
  roleOverride?: Role;
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — app still works in memory */
  }
}

// TODO(backend): replace with `await api.getOrgData()` after sign-in.
function loadData(): AppData {
  return read<AppData>(DATA_KEY, buildSeed());
}

type NewCompany = Omit<Company, 'id' | 'archived' | 'createdAt'>;
type NewContact = Omit<Contact, 'id'>;
type NewRequest = Omit<SponsorshipRequest, 'id' | 'createdAt' | 'updatedAt'>;
type NewPartnership = Omit<Partnership, 'id'>;
type NewInteraction = Omit<Interaction, 'id' | 'authorId'>;
type NewFollowUp = Omit<FollowUp, 'id' | 'done' | 'completedAt'>;

function useStoreValue() {
  const [data, setData] = useState<AppData>(loadData);
  const [session, setSession] = useState<Session | null>(() => read<Session | null>(SESSION_KEY, null));

  useEffect(() => {
    write(DATA_KEY, data);
  }, [data]);
  useEffect(() => {
    write(SESSION_KEY, session);
  }, [session]);

  const membership: Member | undefined = session ? data.members.find((m) => m.userId === session.userId && m.status === 'active') : undefined;
  const role: Role = session?.roleOverride ?? membership?.role ?? 'viewer';
  const can = useMemo(
    () => ({
      edit: role === 'admin' || role === 'editor',
      admin: role === 'admin',
    }),
    [role],
  );

  const companyName = useCallback((id: string) => data.companies.find((c) => c.id === id)?.name ?? 'Unknown company', [data.companies]);

  /** Apply a change and record it in the activity log. */
  const commit = useCallback(
    (change: (d: AppData) => AppData, log?: { text: string; detail: string }) => {
      setData((d) => {
        const next = change(d);
        if (!log || !session) return next;
        return {
          ...next,
          activity: [{ id: uid('a'), actorId: session.userId, at: new Date().toISOString(), ...log }, ...next.activity],
        };
      });
    },
    [session],
  );

  // ---------- Auth & org ----------
  // TODO(backend): replace with real auth (Supabase/Firebase/Auth.js). Google button should start OAuth.
  const loginDemo = () => {
    if (data.org?.id !== 'org_ktp') setData(buildSeed());
    setSession({ userId: DEMO_USER_ID, name: 'Andrew John', email: 'andrew@utdallas.edu' });
  };

  const login = (email: string, name?: string) => {
    const existing = data.members.find((m) => m.email.toLowerCase() === email.toLowerCase());
    if (existing) {
      if (existing.status === 'invited') {
        setData((d) => ({ ...d, members: d.members.map((m) => (m.userId === existing.userId ? { ...m, status: 'active', name: name || m.name } : m)) }));
      }
      setSession({ userId: existing.userId, name: name || existing.name, email: existing.email });
    } else {
      setSession({ userId: uid('u'), name: name || email.split('@')[0], email });
    }
  };

  const logout = () => setSession(null);

  const createOrg = (name: string) => {
    if (!session) return;
    const fresh = emptyData();
    fresh.org = { id: uid('org'), name, inviteCode: name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() + '-' + Math.floor(1000 + Math.random() * 9000), goals: {} };
    fresh.members = [{ userId: session.userId, name: session.name, email: session.email, role: 'admin', status: 'active' }];
    fresh.activity = [{ id: uid('a'), actorId: session.userId, text: `created ${name}`, detail: 'Organization created', at: new Date().toISOString() }];
    setData(fresh);
  };

  /** Returns false when the code doesn't match. */
  const joinOrg = (code: string): boolean => {
    if (!session || !data.org || data.org.inviteCode.toLowerCase() !== code.trim().toLowerCase()) return false;
    commit(
      (d) => {
        const invited = d.members.find((m) => m.email.toLowerCase() === session.email.toLowerCase());
        if (invited) return { ...d, members: d.members.map((m) => (m === invited ? { ...m, userId: session.userId, name: session.name, status: 'active' } : m)) };
        return { ...d, members: [...d.members, { userId: session.userId, name: session.name, email: session.email, role: 'editor', status: 'active' }] };
      },
      { text: `joined ${data.org.name}`, detail: 'New member' },
    );
    return true;
  };

  const updateOrg = (patch: { name?: string; goal?: { semester: string; amount: number } }) =>
    commit(
      (d) =>
        d.org
          ? {
              ...d,
              org: {
                ...d.org,
                name: patch.name ?? d.org.name,
                goals: patch.goal ? { ...d.org.goals, [patch.goal.semester]: patch.goal.amount } : d.org.goals,
              },
            }
          : d,
      { text: 'updated organization settings', detail: 'Settings' },
    );

  // ---------- Members ----------
  const inviteMember = (email: string, inviteRole: Role, title?: string) =>
    commit(
      (d) => ({ ...d, members: [...d.members, { userId: uid('u'), name: email.split('@')[0], email, role: inviteRole, title, status: 'invited' }] }),
      { text: `invited ${email}`, detail: `Invited as ${inviteRole}` },
    );

  const updateMember = (userId: string, patch: Partial<Pick<Member, 'role' | 'title' | 'term'>>) =>
    commit(
      (d) => ({ ...d, members: d.members.map((m) => (m.userId === userId ? { ...m, ...patch } : m)) }),
      { text: `updated ${data.members.find((m) => m.userId === userId)?.name ?? 'a member'}`, detail: patch.role ? `Role set to ${patch.role}` : 'Member updated' },
    );

  const removeMember = (userId: string) =>
    commit(
      (d) => ({ ...d, members: d.members.filter((m) => m.userId !== userId) }),
      { text: `removed ${data.members.find((m) => m.userId === userId)?.name ?? 'a member'}`, detail: 'Member removed' },
    );

  /** One-step leadership handoff: new person becomes Admin, you become Editor. */
  const transferAdmin = (toUserId: string) => {
    if (!session) return;
    const to = data.members.find((m) => m.userId === toUserId);
    commit(
      (d) => ({
        ...d,
        members: d.members.map((m) =>
          m.userId === toUserId ? { ...m, role: 'admin' } : m.userId === session.userId ? { ...m, role: 'editor' } : m,
        ),
      }),
      { text: `transferred admin to ${to?.name ?? 'a member'}`, detail: 'Leadership handoff' },
    );
    setSession((s) => (s ? { ...s, roleOverride: undefined } : s));
  };

  // ---------- Companies ----------
  const addCompany = (input: NewCompany): string => {
    const id = uid('c');
    commit((d) => ({ ...d, companies: [{ ...input, id, archived: false, createdAt: new Date().toISOString() }, ...d.companies] }), {
      text: `added ${input.name}`,
      detail: 'New company',
    });
    return id;
  };

  /** CSV import: adds companies (and a primary contact when the row has one). Skips names that already exist. Returns how many were added. */
  const importCompanies = (rows: Record<string, string>[]): number => {
    const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const seen = new Set(data.companies.map((c) => norm(c.name)));
    const companies: Company[] = [];
    const contacts: Contact[] = [];
    for (const row of rows) {
      const name = (row.name || row.company || row['company name'] || '').trim();
      if (!name || seen.has(norm(name))) continue;
      seen.add(norm(name));
      const id = uid('c');
      companies.push({
        id,
        name,
        industry: row.industry?.trim() || 'Other',
        website: row.website?.trim() || undefined,
        location: (row.location || row.city || '').trim() || undefined,
        tags: (row.tags || '').split(/[;|]/).map((t) => t.trim()).filter(Boolean),
        notes: row.notes?.trim() || undefined,
        archived: false,
        createdAt: new Date().toISOString(),
      });
      const contactName = (row.contact || row['contact name'] || '').trim();
      if (contactName) {
        contacts.push({ id: uid('p'), companyId: id, name: contactName, email: (row.email || row['contact email'] || '').trim() || undefined, title: (row.title || '').trim() || undefined, primary: true, active: true });
      }
    }
    if (companies.length) {
      commit((d) => ({ ...d, companies: [...companies, ...d.companies], contacts: [...d.contacts, ...contacts] }), {
        text: `imported ${companies.length} compan${companies.length === 1 ? 'y' : 'ies'} from CSV`,
        detail: 'CSV import',
      });
    }
    return companies.length;
  };

  const updateCompany = (id: string, patch: Partial<Company>) =>
    commit((d) => ({ ...d, companies: d.companies.map((c) => (c.id === id ? { ...c, ...patch } : c)) }), {
      text: `updated ${companyName(id)}`,
      detail: patch.archived === true ? 'Company archived' : patch.archived === false ? 'Company restored' : 'Company edited',
    });

  // ---------- Contacts ----------
  const saveContact = (input: NewContact & { id?: string }) => {
    const id = input.id ?? uid('p');
    commit(
      (d) => {
        let contacts = input.id ? d.contacts.map((c) => (c.id === id ? { ...c, ...input, id } : c)) : [...d.contacts, { ...input, id }];
        if (input.primary) contacts = contacts.map((c) => (c.companyId === input.companyId && c.id !== id ? { ...c, primary: false } : c));
        return { ...d, contacts };
      },
      { text: `${input.id ? 'updated' : 'added'} contact ${input.name} at ${companyName(input.companyId)}`, detail: 'Contact' },
    );
  };

  // ---------- Sponsorship requests ----------
  const saveRequest = (input: NewRequest & { id?: string }) => {
    const now = new Date().toISOString();
    commit(
      (d) => ({
        ...d,
        requests: input.id
          ? d.requests.map((r) => (r.id === input.id ? { ...r, ...input, id: r.id, updatedAt: now } : r))
          : [{ ...input, id: uid('r'), createdAt: now, updatedAt: now }, ...d.requests],
      }),
      { text: `${input.id ? 'updated' : 'created'} a request for ${companyName(input.companyId)}`, detail: `${input.purpose} · ${money(input.askAmount)}` },
    );
  };

  /** Drag-and-drop stage change. Fills in committed/received amounts automatically. */
  const moveRequest = (id: string, stage: Stage) => {
    const r = data.requests.find((x) => x.id === id);
    if (!r || r.stage === stage) return;
    const now = new Date().toISOString();
    commit(
      (d) => ({
        ...d,
        requests: d.requests.map((x) => {
          if (x.id !== id) return x;
          const next: SponsorshipRequest = { ...x, stage, updatedAt: now };
          if (stage === 'committed' || stage === 'received') {
            next.committedAmount ??= x.askAmount;
            next.committedDate ??= now;
          }
          if (stage === 'received') {
            next.receivedAmount ??= next.committedAmount;
            next.receivedDate ??= now;
          }
          return next;
        }),
        // "Not now" automatically creates a follow-up for next semester (~4 months out)
        followUps:
          stage === 'not_now' && session
            ? [
                ...d.followUps,
                {
                  id: uid('f'),
                  companyId: r.companyId,
                  title: `Reach back out about ${r.purpose}`,
                  dueDate: new Date(Date.now() + 120 * 86400000).toISOString(),
                  assigneeId: r.ownerId,
                  done: false,
                },
              ]
            : d.followUps,
      }),
      {
        text: stage === 'received' ? `marked ${companyName(r.companyId)} payment as received` : `moved ${companyName(r.companyId)} to ${stageInfo(stage).label}`,
        detail: stage === 'received' ? `${money(r.committedAmount ?? r.askAmount)} received` : 'Request updated',
      },
    );
  };

  const deleteRequest = (id: string) => {
    const r = data.requests.find((x) => x.id === id);
    commit((d) => ({ ...d, requests: d.requests.filter((x) => x.id !== id) }), {
      text: `deleted a request for ${r ? companyName(r.companyId) : 'a company'}`,
      detail: 'Request removed',
    });
  };

  // ---------- Partnerships (in-kind) ----------
  const savePartnership = (input: NewPartnership & { id?: string }) =>
    commit(
      (d) => ({
        ...d,
        partnerships: input.id ? d.partnerships.map((p) => (p.id === input.id ? { ...p, ...input, id: p.id } : p)) : [{ ...input, id: uid('pt') }, ...d.partnerships],
      }),
      { text: `${input.id ? 'updated' : 'added'} a partnership with ${companyName(input.companyId)}`, detail: `${input.item} · ${input.quantity}` },
    );

  // ---------- Interactions ----------
  const addInteraction = (input: NewInteraction) => {
    if (!session) return;
    commit((d) => ({ ...d, interactions: [{ ...input, id: uid('i'), authorId: session.userId }, ...d.interactions] }), {
      text: `logged ${input.type === 'email' ? 'an email' : input.type === 'meeting' ? 'a meeting' : input.type === 'call' ? 'a call' : 'an interaction'} with ${companyName(input.companyId)}`,
      detail: 'Interaction added',
    });
  };

  // ---------- Follow-ups ----------
  const saveFollowUp = (input: NewFollowUp & { id?: string }) =>
    commit(
      (d) => ({
        ...d,
        followUps: input.id ? d.followUps.map((f) => (f.id === input.id ? { ...f, ...input, id: f.id } : f)) : [...d.followUps, { ...input, id: uid('f'), done: false }],
      }),
      { text: `${input.id ? 'updated' : 'added'} a follow-up for ${companyName(input.companyId)}`, detail: input.title },
    );

  const toggleFollowUp = (id: string) => {
    const f = data.followUps.find((x) => x.id === id);
    if (!f) return;
    commit(
      (d) => ({
        ...d,
        followUps: d.followUps.map((x) => (x.id === id ? { ...x, done: !x.done, completedAt: !x.done ? new Date().toISOString() : undefined } : x)),
      }),
      { text: `${f.done ? 'reopened' : 'completed'} "${f.title}"`, detail: companyName(f.companyId) },
    );
  };

  // ---------- Dev helpers ----------
  const setRoleOverride = (r?: Role) => setSession((s) => (s ? { ...s, roleOverride: r } : s));
  const resetDemo = () => {
    setData(buildSeed());
    setSession({ userId: DEMO_USER_ID, name: 'Andrew John', email: 'andrew@utdallas.edu' });
  };

  return {
    data,
    session,
    membership,
    role,
    can,
    companyName,
    actions: {
      loginDemo,
      login,
      logout,
      createOrg,
      joinOrg,
      updateOrg,
      inviteMember,
      updateMember,
      removeMember,
      transferAdmin,
      addCompany,
      importCompanies,
      updateCompany,
      saveContact,
      saveRequest,
      moveRequest,
      deleteRequest,
      savePartnership,
      addInteraction,
      saveFollowUp,
      toggleFollowUp,
      setRoleOverride,
      resetDemo,
    },
  };
}

export type Store = ReturnType<typeof useStoreValue>;
const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const value = useStoreValue();
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside <StoreProvider>');
  return ctx;
}
