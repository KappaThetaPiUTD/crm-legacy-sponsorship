// Sample data for the Evergreen demo org.
// Dates are set relative to today, so deadlines always look current.
// Every number on the dashboard is calculated from these records.

export type Stage = 'prospect' | 'contacted' | 'in_talks' | 'committed' | 'received'
export type Tier = 'unknown' | 'bronze' | 'silver' | 'gold' | 'partner'
export type Role = 'Admin' | 'Editor' | 'Viewer'

export type Company = {
  id: string
  name: string
  industry: string
  website: string
  location: string
  tier: Tier
  notes: string
  archivedAt: string | null
}

export type Contact = {
  id: string
  companyId: string
  name: string
  title: string
  email: string
  phone: string
  isPrimary: boolean
  isActive: boolean
}

export type Semester = {
  id: string
  name: string
  startsOn: string
  endsOn: string
  fundraisingGoal: number
}

export type SponsorshipRequest = {
  id: string
  companyId: string
  semesterId: string
  ownerId: string | null
  stage: Stage
  amount: number
  tier: Tier
  purpose: string
  updatedOn: string
}

export type FollowUp = {
  id: string
  companyId: string
  assigneeId: string | null
  task: string
  dueOn: string
  done: boolean
  completedOn: string | null
}

export type Member = {
  id: string
  name: string
  email: string
  title: string
  role: Role
}

export type Deliverable = { id: string; label: string; done: boolean }

export type ActivityEntry = {
  id: string
  at: string
  actorId: string | null
  text: string
  companyId?: string
}

export type PastGift = { companyId: string; semesterName: string; amount: number }

// ---- Dates -------------------------------------------------------------
// Today's date as YYYY-MM-DD in local time.
const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const TODAY = isoOf(new Date())

// A date `days` from today (negative for the past).
const rel = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return isoOf(d)
}
const relAt = (days: number, time: string) => `${rel(days)}T${time}:00`

// A deadline `days` from today, moved to Monday if it lands on a weekend.
const due = (days: number) => {
  const d = new Date()
  d.setDate(d.getDate() + days)
  if (days > 0 && d.getDay() === 6) d.setDate(d.getDate() + 2)
  if (days > 0 && d.getDay() === 0) d.setDate(d.getDate() + 1)
  return isoOf(d)
}

// The current semester, using a typical UT Dallas calendar.
function semesterFor(date: Date) {
  const y = date.getFullYear()
  const m = date.getMonth() + 1
  if (m >= 8) return { term: 'Fall', year: y, startsOn: `${y}-08-24`, endsOn: `${y}-12-18` }
  if (m >= 6) return { term: 'Summer', year: y, startsOn: `${y}-05-26`, endsOn: `${y}-08-07` }
  return { term: 'Spring', year: y, startsOn: `${y}-01-12`, endsOn: `${y}-05-15` }
}
const current = semesterFor(new Date())
// The two regular (fall/spring) semesters before this one.
const previous = (term: string, year: number): [string, number] =>
  term === 'Fall' ? ['Spring', year] : ['Fall', year - 1]
const [prevTerm1, prevYear1] = previous(current.term, current.year)
const [prevTerm2, prevYear2] = previous(prevTerm1, prevYear1)
const CURRENT_NAME = `${current.term} ${current.year}`
const PREV_1 = `${prevTerm1} ${prevYear1}`
const PREV_2 = `${prevTerm2} ${prevYear2}`

export const org = { name: 'Kappa Theta Pi', type: 'Student organization', initials: 'KΘΠ' }
export const currentUserId = 'm-aj'

// Totals from before this semester that are not stored as individual records.
export const history = {
  priorAllTime: 37400,
  priorSponsorCount: 30,
  lastSemesterName: PREV_1,
  lastSemesterReceived: 9500,
}

export const semesters: Semester[] = [
  { id: `s-${current.term.toLowerCase()}-${current.year}`, name: CURRENT_NAME, startsOn: current.startsOn, endsOn: current.endsOn, fundraisingGoal: 20000 },
]
export const currentSemesterId = semesters[0].id

export const members: Member[] = [
  { id: 'm-aj', name: 'Andrew John', email: 'andrew@example.com', title: 'Pledge', role: 'Admin' },
  { id: 'm-ar', name: 'Avinash Rao', email: 'avinash@example.com', title: 'Pledge', role: 'Editor' },
  { id: 'm-mc', name: 'Mithilesh Choppari', email: 'mith@example.com', title: 'Pledge', role: 'Editor' },
  { id: 'm-sp', name: 'Sreehitha Ponnapati', email: 'sreehitha@example.com', title: 'Pledge', role: 'Viewer' },
  { id: 'm-rb', name: 'Rishith Bobboru', email: 'rishith@example.com', title: 'Pledge', role: 'Viewer' },
]

const company = (id: string, name: string, industry: string, website: string, location: string, tier: Tier, notes = ''): Company =>
  ({ id, name, industry, website, location, tier, notes, archivedAt: null })

export const companies: Company[] = [
  company('c-ti', 'Texas Instruments', 'Technology', 'ti.com', 'Dallas, TX', 'gold', 'Interested in sponsoring the engineering showcase. Wants logo placement on the banner.'),
  company('c-cf', 'Capital Factory', 'Technology', 'capitalfactory.com', 'Austin, TX', 'silver'),
  company('c-sf', 'State Farm', 'Insurance', 'statefarm.com', 'Richardson, TX', 'bronze'),
  company('c-jpm', 'JPMorgan Chase', 'Financial services', 'jpmorganchase.com', 'Plano, TX', 'bronze'),
  company('c-att', 'AT&T', 'Telecommunications', 'att.com', 'Dallas, TX', 'silver'),
  company('c-dell', 'Dell Technologies', 'Technology', 'dell.com', 'Round Rock, TX', 'silver'),
  company('c-rc', "Raising Cane's", 'Food & beverage', 'raisingcanes.com', 'Plano, TX', 'bronze', 'Prefers in-kind catering over cash.'),
  company('c-pep', 'PepsiCo', 'Consumer goods', 'pepsico.com', 'Plano, TX', 'silver'),
  company('c-toy', 'Toyota North America', 'Automotive', 'toyota.com', 'Plano, TX', 'gold'),
  company('c-goog', 'Google', 'Technology', 'google.com', 'Austin, TX', 'partner'),
  company('c-del', 'Deloitte', 'Professional services', 'deloitte.com', 'Dallas, TX', 'silver'),
  company('c-cap1', 'Capital One', 'Financial services', 'capitalone.com', 'Plano, TX', 'silver'),
  company('c-heb', 'H-E-B', 'Grocery', 'heb.com', 'Frisco, TX', 'bronze'),
  company('c-cfa', 'Chick-fil-A', 'Food & beverage', 'chick-fil-a.com', 'Richardson, TX', 'bronze', 'Provided food for rush week.'),
  company('c-lm', 'Lockheed Martin', 'Aerospace & defense', 'lockheedmartin.com', 'Grand Prairie, TX', 'gold'),
  company('c-sam', 'Samsung', 'Technology', 'samsung.com', 'Richardson, TX', 'silver'),
]

const contact = (id: string, companyId: string, name: string, title: string, email: string, isPrimary = true): Contact =>
  ({ id, companyId, name, title, email, phone: '', isPrimary, isActive: true })

export const contacts: Contact[] = [
  contact('p1', 'c-ti', 'Priya Raman', 'University Relations Manager', 'priya.r@example.com'),
  contact('p2', 'c-cf', 'Rachel Kim', 'Community Lead', 'rachel.k@example.com'),
  contact('p3', 'c-sf', 'Marcus Lee', 'Campus Recruiter', 'marcus.l@example.com'),
  contact('p4', 'c-jpm', 'Elena Torres', 'Campus Recruiting', 'elena.t@example.com'),
  contact('p5', 'c-att', 'David Nguyen', 'Early Careers Lead', 'david.n@example.com'),
  contact('p6', 'c-dell', 'Sarah Patel', 'University Programs', 'sarah.p@example.com'),
  contact('p7', 'c-rc', 'Jamie Brooks', 'Local Marketing Manager', 'jamie.b@example.com'),
  contact('p8', 'c-pep', 'Olivia Chen', 'Campus Partnerships', 'olivia.c@example.com'),
  contact('p9', 'c-toy', 'Kevin Wright', 'Talent Acquisition', 'kevin.w@example.com'),
  contact('p10', 'c-goog', 'Aisha Johnson', 'University Programs', 'aisha.j@example.com'),
  contact('p11', 'c-del', 'Ben Carter', 'Campus Recruiter', 'ben.c@example.com'),
  contact('p12', 'c-cap1', 'Nina Shah', 'University Relations', 'nina.s@example.com'),
  contact('p13', 'c-heb', 'Luis Garcia', 'Store Manager', 'luis.g@example.com'),
  contact('p14', 'c-cfa', 'Grace Miller', 'Owner/Operator', 'grace.m@example.com'),
  contact('p15', 'c-lm', 'Tom Alvarez', 'STEM Outreach', 'tom.a@example.com'),
  contact('p16', 'c-sam', 'Hannah Park', 'Campus Engagement', 'hannah.p@example.com'),
  { id: 'p17', companyId: 'c-ti', name: 'Mark Ellis', title: 'Former campus contact', email: 'mark.e@example.com', phone: '', isPrimary: false, isActive: false },
]

const req = (id: string, companyId: string, stage: Stage, amount: number, tier: Tier, purpose: string, updatedOn: string, ownerId = 'm-aj'): SponsorshipRequest =>
  ({ id, companyId, semesterId: currentSemesterId, ownerId, stage, amount, tier, purpose, updatedOn })

export const requests: SponsorshipRequest[] = [
  req('r1', 'c-ti', 'prospect', 5000, 'gold', 'Engineering showcase', rel(-17)),
  req('r2', 'c-cf', 'prospect', 2500, 'silver', 'Career night', rel(-15)),
  req('r3', 'c-sf', 'contacted', 1000, 'bronze', 'Member workshops', rel(-4)),
  req('r4', 'c-jpm', 'contacted', 750, 'bronze', 'Recruitment week', rel(-14)),
  req('r5', 'c-att', 'in_talks', 3500, 'silver', 'Technology conference', rel(-3)),
  req('r6', 'c-dell', 'in_talks', 2000, 'silver', 'Hackathon travel', rel(-13), 'm-ar'),
  req('r7', 'c-rc', 'committed', 1750, 'bronze', 'Chapter catering', rel(-1)),
  req('r8', 'c-pep', 'committed', 2750, 'silver', 'Semester programs', rel(-10)),
  req('r9', 'c-toy', 'received', 4750, 'gold', 'Leadership summit', rel(-6)),
  req('r10', 'c-goog', 'received', 6500, 'partner', 'Technology workshop series', rel(-7)),
]

export const followUps: FollowUp[] = [
  { id: 'f1', companyId: 'c-ti', assigneeId: 'm-aj', task: 'Send revised Gold tier proposal', dueOn: rel(0), done: false, completedOn: null },
  { id: 'f2', companyId: 'c-rc', assigneeId: 'm-aj', task: 'Follow up with Jamie about catering', dueOn: due(1), done: false, completedOn: null },
  { id: 'f3', companyId: 'c-cf', assigneeId: 'm-aj', task: 'Schedule intro call with Rachel', dueOn: due(4), done: false, completedOn: null },
  { id: 'f4', companyId: 'c-att', assigneeId: 'm-aj', task: 'Confirm booth requirements for career fair', dueOn: due(7), done: false, completedOn: null },
  { id: 'f5', companyId: 'c-dell', assigneeId: 'm-ar', task: 'Share hackathon budget breakdown', dueOn: due(3), done: false, completedOn: null },
  { id: 'f6', companyId: 'c-goog', assigneeId: 'm-aj', task: 'Send thank-you note and event photos', dueOn: rel(-5), done: true, completedOn: rel(-6) },
  { id: 'f7', companyId: 'c-toy', assigneeId: 'm-sp', task: 'Confirm logo files for event shirts', dueOn: rel(-7), done: true, completedOn: rel(-8) },
]

export const pastGifts: PastGift[] = [
  { companyId: 'c-pep', semesterName: PREV_1, amount: 2500 },
  { companyId: 'c-sf', semesterName: PREV_2, amount: 1000 },
  { companyId: 'c-jpm', semesterName: PREV_1, amount: 750 },
  { companyId: 'c-toy', semesterName: PREV_1, amount: 4000 },
  { companyId: 'c-goog', semesterName: PREV_2, amount: 5000 },
  { companyId: 'c-del', semesterName: PREV_1, amount: 1500 },
  { companyId: 'c-cap1', semesterName: PREV_1, amount: 1200 },
  { companyId: 'c-heb', semesterName: PREV_2, amount: 800 },
  { companyId: 'c-cfa', semesterName: PREV_1, amount: 600 },
  { companyId: 'c-lm', semesterName: PREV_2, amount: 2000 },
  { companyId: 'c-sam', semesterName: PREV_1, amount: 1000 },
]

export const defaultDeliverables = ['Logo on event shirts', 'Booth or table at event', 'Social media post', 'Thank-you note sent']

export const deliverables: Record<string, Deliverable[]> = {
  r9: [
    { id: 'd1', label: 'Logo on event shirts', done: true },
    { id: 'd2', label: 'Booth at leadership summit', done: false },
    { id: 'd3', label: 'Social media post', done: false },
    { id: 'd4', label: 'Thank-you note sent', done: false },
  ],
  r10: [
    { id: 'd1', label: 'Logo on workshop slides', done: true },
    { id: 'd2', label: 'Social media post', done: true },
    { id: 'd3', label: 'Thank-you note sent', done: true },
    { id: 'd4', label: 'End-of-semester impact report', done: false },
  ],
}

export const activity: ActivityEntry[] = [
  { id: 'a1', at: relAt(-1, '16:20'), actorId: 'm-aj', text: "moved Raising Cane's to Committed", companyId: 'c-rc' },
  { id: 'a2', at: relAt(-2, '11:05'), actorId: 'm-ar', text: 'added Sarah Patel as a contact at Dell Technologies', companyId: 'c-dell' },
  { id: 'a3', at: relAt(-3, '14:40'), actorId: 'm-aj', text: 'moved AT&T to In talks', companyId: 'c-att' },
  { id: 'a4', at: relAt(-6, '09:30'), actorId: 'm-aj', text: 'marked $4,750 from Toyota North America as received', companyId: 'c-toy' },
  { id: 'a5', at: relAt(-6, '09:15'), actorId: 'm-aj', text: 'completed “Send thank-you note and event photos”', companyId: 'c-goog' },
  { id: 'a6', at: relAt(-8, '18:00'), actorId: 'm-sp', text: 'completed “Confirm logo files for event shirts”', companyId: 'c-toy' },
  { id: 'a7', at: `${current.startsOn}T10:00:00`, actorId: 'm-mc', text: `created the ${CURRENT_NAME} semester with a $20,000 goal` },
]
