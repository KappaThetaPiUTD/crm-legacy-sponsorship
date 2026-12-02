// Shared data types. These mirror what the backend should return.
// Keep this file in sync with your backend teammate's database schema.

export type Role = 'admin' | 'editor' | 'viewer';

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Member {
  userId: string;
  name: string;
  email: string;
  role: Role;
  title?: string; // e.g. "External VP"
  term?: string; // e.g. "Fall 2026"
  status: 'active' | 'invited';
}

export interface Org {
  id: string;
  name: string;
  inviteCode: string;
  goals: Record<string, number>; // semester label -> fundraising goal, e.g. { "Fall 2026": 20000 }
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  website?: string;
  location?: string;
  tags: string[];
  notes?: string;
  archived: boolean;
  createdAt: string; // ISO date
}

export interface Contact {
  id: string;
  companyId: string;
  name: string;
  title?: string;
  email?: string;
  phone?: string;
  linkedin?: string;
  notes?: string;
  primary: boolean;
  active: boolean;
  relationshipOwnerId?: string;
}

export type Stage =
  | 'prospect'
  | 'contacted'
  | 'in_talks'
  | 'committed'
  | 'received'
  | 'declined'
  | 'not_now';

export interface SponsorshipRequest {
  id: string;
  companyId: string;
  contactId?: string;
  purpose: string; // event or purpose, e.g. "Career night"
  semester: string; // e.g. "Fall 2026"
  tier?: string;
  askAmount: number;
  committedAmount?: number;
  committedDate?: string;
  receivedAmount?: number;
  receivedDate?: string;
  stage: Stage;
  ownerId: string; // officer responsible
  createdAt: string;
  updatedAt: string;
}

export type PartnershipStage = 'in_talks' | 'committed' | 'received' | 'declined';

export interface Partnership {
  id: string;
  companyId: string;
  item: string; // e.g. "Energy drinks"
  quantity: string; // e.g. "20 cases"
  estValue?: number;
  stage: PartnershipStage;
  expectedDate?: string;
  notes?: string;
  semester: string;
  ownerId: string;
}

export type InteractionType = 'email' | 'call' | 'meeting' | 'career_fair' | 'other';

export interface Interaction {
  id: string;
  companyId: string;
  contactId?: string;
  type: InteractionType;
  date: string;
  summary: string;
  authorId: string;
}

export interface FollowUp {
  id: string;
  companyId: string;
  title: string;
  dueDate: string;
  assigneeId: string;
  done: boolean;
  completedAt?: string;
}

export interface ActivityEntry {
  id: string;
  actorId: string;
  text: string; // "moved Texas Instruments to In talks"
  detail: string; // "Request updated"
  at: string;
}

export interface AppData {
  org: Org | null;
  members: Member[];
  companies: Company[];
  contacts: Contact[];
  requests: SponsorshipRequest[];
  partnerships: Partnership[];
  interactions: Interaction[];
  followUps: FollowUp[];
  activity: ActivityEntry[];
}
