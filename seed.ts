// Demo data for "Kappa Theta Pi". Dates are relative to today so the demo always looks fresh.
// Delete this file once the app is connected to the real backend.
import type { AppData, Company, Contact, FollowUp, Interaction, Partnership, SponsorshipRequest } from '../lib/types';
import { daysFromNow, previousSemester, semesterOf } from '../lib/format';

export const DEMO_USER_ID = 'u_andrew';

export function buildSeed(): AppData {
  const cur = semesterOf();
  const prev = previousSemester(cur);
  const prev2 = previousSemester(prev);
  const prev3 = previousSemester(prev2);

  const company = (id: string, name: string, industry: string, extra: Partial<Company> = {}): Company => ({
    id,
    name,
    industry,
    tags: [],
    archived: false,
    createdAt: daysFromNow(-400),
    ...extra,
  });

  const companies: Company[] = [
    company('c_ti', 'Texas Instruments', 'Technology', { website: 'ti.com', location: 'Dallas, TX', tags: ['tech', 'local'], notes: 'Strong UTD recruiting pipeline. Interested in engineering events.' }),
    company('c_pepsi', 'PepsiCo', 'Consumer goods', { website: 'pepsico.com', location: 'Plano, TX', tags: ['local'] }),
    company('c_statefarm', 'State Farm', 'Insurance', { website: 'statefarm.com', location: 'Richardson, TX', tags: ['local'] }),
    company('c_capfactory', 'Capital Factory', 'Technology', { website: 'capitalfactory.com', location: 'Dallas, TX', tags: ['startups'], createdAt: daysFromNow(-20) }),
    company('c_canes', "Raising Cane's", 'Food & beverage', { website: 'raisingcanes.com', location: 'Plano, TX', tags: ['local', 'food'] }),
    company('c_att', 'AT&T', 'Telecommunications', { website: 'att.com', location: 'Dallas, TX', tags: ['tech'] }),
    company('c_dell', 'Dell', 'Technology', { website: 'dell.com', location: 'Round Rock, TX', tags: ['tech', 'alumni-owned'] }),
    company('c_toyota', 'Toyota', 'Automotive', { website: 'toyota.com', location: 'Plano, TX', tags: ['local'] }),
    company('c_google', 'Google', 'Technology', { website: 'google.com', location: 'Austin, TX', tags: ['tech'] }),
    company('c_jpm', 'JPMorgan Chase', 'Finance', { website: 'jpmorganchase.com', location: 'Plano, TX' }),
    company('c_deloitte', 'Deloitte', 'Consulting', { website: 'deloitte.com', location: 'Dallas, TX', tags: ['alumni-owned'] }),
    company('c_cfa', 'Chick-fil-A', 'Food & beverage', { location: 'Richardson, TX', tags: ['local', 'food'] }),
    company('c_heb', 'H-E-B', 'Retail', { location: 'Plano, TX', tags: ['local'] }),
    company('c_adobe', 'Adobe', 'Technology', { website: 'adobe.com', tags: ['tech'] }),
    company('c_monster', 'Monster Energy', 'Food & beverage', { tags: ['food'] }),
    company('c_southwest', 'Southwest Airlines', 'Other', { location: 'Dallas, TX', tags: ['local'] }),
    company('c_capone', 'Capital One', 'Finance', { location: 'Plano, TX' }),
  ];

  const contact = (id: string, companyId: string, name: string, title: string, email: string, extra: Partial<Contact> = {}): Contact => ({
    id,
    companyId,
    name,
    title,
    email,
    primary: true,
    active: true,
    ...extra,
  });

  const contacts: Contact[] = [
    contact('p_ti1', 'c_ti', 'Maria Chen', 'University Relations Manager', 'maria.chen@ti.example', { phone: '(214) 555-0142', notes: 'Prefers email. Loves the engineering showcase.' }),
    contact('p_ti2', 'c_ti', 'Kevin Park', 'Campus Recruiter', 'kevin.park@ti.example', { primary: false }),
    contact('p_pepsi', 'c_pepsi', 'Aisha Johnson', 'Community Engagement Lead', 'aisha.j@pepsico.example'),
    contact('p_sf', 'c_statefarm', 'Mike Torres', 'Agency Owner', 'mike.torres@statefarm.example', { phone: '(972) 555-0188', relationshipOwnerId: 'u_sofia', notes: 'Warm intro through Sofia.' }),
    contact('p_cf', 'c_capfactory', 'Rachel Kim', 'Community Director', 'rachel@capitalfactory.example'),
    contact('p_canes', 'c_canes', 'Jamie Rivera', 'Local Marketing Manager', 'jamie.rivera@canes.example', { phone: '(469) 555-0110' }),
    contact('p_att', 'c_att', 'David Nguyen', 'Early Careers Program Lead', 'david.n@att.example'),
    contact('p_dell', 'c_dell', 'Lauren Brooks', 'University Programs', 'lauren.brooks@dell.example'),
    contact('p_toyota', 'c_toyota', 'Chris Patel', 'Diversity & Inclusion Partner', 'chris.patel@toyota.example'),
    contact('p_google', 'c_google', 'Sam Ortiz', 'University Programs Specialist', 'sam.ortiz@google.example'),
    contact('p_google_old', 'c_google', 'Ben Walsh', 'Recruiter', 'ben.walsh@google.example', { primary: false, active: false, notes: 'Left Google in 2025.' }),
    contact('p_jpm', 'c_jpm', 'Olivia Grant', 'Campus Recruiting', 'olivia.grant@jpm.example'),
    contact('p_deloitte', 'c_deloitte', 'Nathan Reed', 'Senior Manager (alum)', 'nreed@deloitte.example', { relationshipOwnerId: 'u_daniel' }),
    contact('p_cfa', 'c_cfa', 'Grace Kim', 'Operator', 'grace@cfa-richardson.example'),
    contact('p_heb', 'c_heb', 'Luis Romero', 'Store Director', 'lromero@heb.example'),
    contact('p_adobe', 'c_adobe', 'Emily Shaw', 'Education Partnerships', 'eshaw@adobe.example'),
    contact('p_monster', 'c_monster', 'Tyler Brooks', 'Field Marketing Rep', 'tbrooks@monster.example'),
  ];

  let n = 0;
  const req = (
    companyId: string,
    purpose: string,
    semester: string,
    stage: SponsorshipRequest['stage'],
    askAmount: number,
    daysAgo: number,
    extra: Partial<SponsorshipRequest> = {},
  ): SponsorshipRequest => {
    const done = stage === 'committed' || stage === 'received';
    return {
      id: `r_${++n}`,
      companyId,
      contactId: contacts.find((c) => c.companyId === companyId && c.primary)?.id,
      purpose,
      semester,
      stage,
      askAmount,
      committedAmount: done ? askAmount : undefined,
      committedDate: done ? daysFromNow(-daysAgo - 10) : undefined,
      receivedAmount: stage === 'received' ? askAmount : undefined,
      receivedDate: stage === 'received' ? daysFromNow(-daysAgo) : undefined,
      ownerId: DEMO_USER_ID,
      createdAt: daysFromNow(-daysAgo - 30),
      updatedAt: daysFromNow(-daysAgo),
      ...extra,
    };
  };

  const requests: SponsorshipRequest[] = [
    // Current semester
    req('c_capfactory', 'Career night', cur, 'prospect', 2500, 3),
    req('c_dell', 'Hackathon travel', cur, 'prospect', 2000, 6, { ownerId: 'u_sofia' }),
    req('c_statefarm', 'Member workshops', cur, 'contacted', 1000, 1, { ownerId: 'u_sofia' }),
    req('c_jpm', 'Recruitment mixer', cur, 'contacted', 750, 9),
    req('c_ti', 'Engineering showcase', cur, 'in_talks', 5000, 0, { tier: 'Gold' }),
    req('c_att', 'Technology conference', cur, 'in_talks', 3500, 4, { tier: 'Silver' }),
    req('c_canes', 'Chapter catering', cur, 'committed', 1750, 2),
    req('c_pepsi', 'Fall programs', cur, 'committed', 2750, 12, { tier: 'Silver' }),
    req('c_toyota', 'Leadership conference', cur, 'received', 4750, 20, { tier: 'Gold' }),
    req('c_google', 'Technology workshop series', cur, 'received', 6500, 35, { tier: 'Gold' }),
    req('c_southwest', 'Conference travel', cur, 'not_now', 3000, 40, { ownerId: 'u_daniel' }),
    // Previous semesters (history)
    req('c_google', 'Tech talk series', prev, 'received', 5000, 200),
    req('c_deloitte', 'Case competition', prev, 'received', 3000, 190, { ownerId: 'u_daniel' }),
    req('c_cfa', 'Philanthropy week', prev, 'received', 1200, 210),
    req('c_statefarm', 'Financial literacy night', prev, 'received', 1000, 220),
    req('c_toyota', 'Leadership retreat', prev, 'received', 4000, 230),
    req('c_capone', 'Spring formal', prev, 'declined', 2000, 240),
    req('c_pepsi', 'Career night', prev2, 'received', 2500, 380),
    req('c_jpm', 'Networking night', prev2, 'received', 750, 375),
    req('c_deloitte', 'Consulting workshop', prev2, 'received', 2500, 390, { ownerId: 'u_daniel' }),
    req('c_ti', 'Engineering showcase', prev2, 'received', 3000, 400),
    req('c_heb', 'Philanthropy 5K', prev2, 'received', 1500, 395),
    req('c_google', 'Hack night', prev3, 'received', 4000, 560),
    req('c_statefarm', 'Spring social', prev3, 'received', 1000, 570),
  ];

  const partnerships: Partnership[] = [
    { id: 'pt_1', companyId: 'c_adobe', item: 'Creative Cloud licenses', quantity: '25 student licenses', estValue: 2500, stage: 'in_talks', notes: 'Under discussion', semester: cur, ownerId: DEMO_USER_ID },
    { id: 'pt_2', companyId: 'c_monster', item: 'Energy drinks', quantity: '20 cases', estValue: 600, stage: 'committed', expectedDate: daysFromNow(10), semester: cur, ownerId: DEMO_USER_ID },
    { id: 'pt_3', companyId: 'c_cfa', item: 'Catering trays', quantity: '6 trays for rush week', estValue: 450, stage: 'received', expectedDate: daysFromNow(-50), semester: cur, ownerId: 'u_sofia' },
  ];

  let i = 0;
  const ix = (companyId: string, type: Interaction['type'], daysAgo: number, summary: string, authorId = DEMO_USER_ID): Interaction => ({
    id: `i_${++i}`,
    companyId,
    contactId: contacts.find((c) => c.companyId === companyId && c.primary)?.id,
    type,
    date: daysFromNow(-daysAgo, 15),
    summary,
    authorId,
  });

  const interactions: Interaction[] = [
    ix('c_ti', 'meeting', 0, 'Met Maria on Zoom. She wants a revised Gold tier proposal with booth + logo on shirts.'),
    ix('c_ti', 'email', 14, 'Sent first ask for the engineering showcase with sponsorship packet.'),
    ix('c_ti', 'career_fair', 60, 'Talked with Kevin at the UTD career fair; he pointed us to Maria.'),
    ix('c_statefarm', 'call', 1, 'Mike is interested in hosting 2 member workshops. Wants dates.', 'u_sofia'),
    ix('c_canes', 'call', 0, 'Jamie confirmed $1,750 for chapter catering. Will send invoice details.', 'u_sofia'),
    ix('c_capfactory', 'email', 20, 'Cold email to Rachel about career night.'),
    ix('c_att', 'meeting', 4, 'David asked for attendance numbers from last year.'),
    ix('c_dell', 'email', 6, 'Lauren replied — budget opens next month.', 'u_sofia'),
    ix('c_pepsi', 'email', 12, 'Aisha confirmed renewal at Silver tier.'),
    ix('c_toyota', 'email', 20, 'Payment received. Sent thank-you note.'),
    ix('c_google', 'meeting', 35, 'Workshop series kickoff. Check received.'),
    ix('c_jpm', 'email', 9, 'Reached out to Olivia about the recruitment mixer.'),
    ix('c_southwest', 'call', 40, 'They said reach back out next semester.', 'u_daniel'),
    ix('c_deloitte', 'meeting', 190, 'Case competition went great; Nathan wants to do it again.', 'u_daniel'),
    ix('c_cfa', 'email', 160, 'Thank-you + photos sent for philanthropy week.'),
    ix('c_heb', 'email', 380, 'Thanked Luis for the 5K sponsorship.'),
  ];

  const fu = (companyId: string, title: string, dueIn: number, assigneeId = DEMO_USER_ID, done = false): FollowUp => ({
    id: `f_${companyId}_${dueIn}_${assigneeId}`,
    companyId,
    title,
    dueDate: daysFromNow(dueIn),
    assigneeId,
    done,
    completedAt: done ? daysFromNow(dueIn) : undefined,
  });

  const followUps: FollowUp[] = [
    fu('c_statefarm', 'Send workshop dates to Mike', -2),
    fu('c_ti', 'Send revised Gold tier proposal', 0),
    fu('c_canes', 'Follow up with Jamie about catering invoice', 1),
    fu('c_capfactory', 'Schedule intro call with Rachel', 3),
    fu('c_att', 'Confirm booth requirements for career fair', 6),
    fu('c_dell', 'Check in with Lauren when budget opens', 25, 'u_sofia'),
    fu('c_jpm', 'Nudge Olivia if no reply', 2, 'u_daniel'),
    fu('c_google', 'Send thank-you + event photos', -30, DEMO_USER_ID, true),
    fu('c_toyota', 'Send thank-you note', -19, DEMO_USER_ID, true),
  ];

  return {
    org: { id: 'org_ktp', name: 'Kappa Theta Pi', inviteCode: 'KTP-2026', goals: { [cur]: 20000, [prev]: 18000 } },
    members: [
      { userId: 'u_andrew', name: 'Andrew John', email: 'andrew@utdallas.edu', role: 'admin', title: 'External VP', term: cur, status: 'active' },
      { userId: 'u_sofia', name: 'Sofia Martinez', email: 'sofia@utdallas.edu', role: 'editor', title: 'Sponsorship Chair', term: cur, status: 'active' },
      { userId: 'u_daniel', name: 'Daniel Lee', email: 'daniel@utdallas.edu', role: 'editor', title: 'Treasurer', term: cur, status: 'active' },
      { userId: 'u_priya', name: 'Priya Shah', email: 'priya@utdallas.edu', role: 'viewer', title: 'President', term: cur, status: 'active' },
    ],
    companies,
    contacts,
    requests,
    partnerships,
    interactions,
    followUps,
    activity: [
      { id: 'a_1', actorId: 'u_andrew', text: 'moved Texas Instruments to In talks', detail: 'Request updated', at: new Date(Date.now() - 18 * 60000).toISOString() },
      { id: 'a_2', actorId: 'u_sofia', text: "logged a call with Raising Cane's", detail: 'Interaction added', at: new Date(Date.now() - 2 * 3600000).toISOString() },
      { id: 'a_3', actorId: 'u_sofia', text: 'logged a call with State Farm', detail: 'Interaction added', at: daysFromNow(-1, 15) },
      { id: 'a_4', actorId: 'u_andrew', text: 'marked Toyota payment as received', detail: '$4,750 received', at: daysFromNow(-20, 15) },
      { id: 'a_5', actorId: 'u_andrew', text: 'added Capital Factory', detail: 'New company', at: daysFromNow(-20, 10) },
    ],
  };
}

export function emptyData(): AppData {
  return { org: null, members: [], companies: [], contacts: [], requests: [], partnerships: [], interactions: [], followUps: [], activity: [] };
}
