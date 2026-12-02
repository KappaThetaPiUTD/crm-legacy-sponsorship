import type { PartnershipStage, Stage } from './types';

export const DAY = 24 * 60 * 60 * 1000;

/** ISO string for a date `days` from today (negative = past). */
export function daysFromNow(days: number, hour = 12): string {
  const d = new Date();
  d.setHours(hour, 0, 0, 0);
  return new Date(d.getTime() + days * DAY).toISOString();
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

/** Spring = Jan–Jun, Fall = Jul–Dec. */
export function semesterOf(date: Date | string = new Date()): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return `${d.getMonth() < 6 ? 'Spring' : 'Fall'} ${d.getFullYear()}`;
}

export function previousSemester(label: string): string {
  const [season, yearStr] = label.split(' ');
  const year = Number(yearStr);
  return season === 'Fall' ? `Spring ${year}` : `Fall ${year - 1}`;
}

/** Current semester plus the last few, newest first. */
export function semesterOptions(count = 6): string[] {
  const out = [semesterOf()];
  const next = semesterOf().startsWith('Fall')
    ? `Spring ${new Date().getFullYear() + 1}`
    : `Fall ${new Date().getFullYear()}`;
  while (out.length < count) out.push(previousSemester(out[out.length - 1]));
  return [next, ...out];
}

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
export const money = (n: number | undefined | null) => (n == null ? '—' : usd.format(n));

export function startOfDay(d: Date | string): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

/** Whole days between today and the date (negative = past). */
export function daysUntil(iso: string): number {
  return Math.round((startOfDay(iso).getTime() - startOfDay(new Date()).getTime()) / DAY);
}

export function shortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const sameYear = d.getFullYear() === new Date().getFullYear();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** "Today", "Yesterday", "Oct 18, 2025" */
export function relativeDay(iso?: string): string {
  if (!iso) return '—';
  const n = daysUntil(iso);
  if (n === 0) return 'Today';
  if (n === -1) return 'Yesterday';
  if (n === 1) return 'Tomorrow';
  return shortDate(iso);
}

/** "18 minutes ago", "2 hours ago", "Yesterday", "Apr 14" */
export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return 'Just now';
  if (min < 60) return `${min} minute${min === 1 ? '' : 's'} ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24 && daysUntil(iso) === 0) return `${hr} hour${hr === 1 ? '' : 's'} ago`;
  return relativeDay(iso);
}

/** Due label for follow-ups: "Overdue · 2 days", "Due today", "Due tomorrow", "Fri, Apr 18" */
export function dueLabel(iso: string): { text: string; tone: 'red' | 'amber' | 'gray' } {
  const n = daysUntil(iso);
  if (n < 0) return { text: `Overdue · ${-n} day${n === -1 ? '' : 's'}`, tone: 'red' };
  if (n === 0) return { text: 'Due today', tone: 'red' };
  if (n === 1) return { text: 'Due tomorrow', tone: 'amber' };
  return {
    text: new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }),
    tone: 'gray',
  };
}

/** yyyy-mm-dd for <input type="date"> */
export function toDateInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromDateInput(v: string): string {
  const [y, m, d] = v.split('-').map(Number);
  return new Date(y, m - 1, d, 12).toISOString();
}

export function initials(name: string): string {
  const words = name.replace(/[^A-Za-z0-9& ]/g, '').split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export const STAGES: { id: Stage; label: string; dot: string; bar: string; pill: string }[] = [
  { id: 'prospect', label: 'Prospect', dot: 'bg-slate-500', bar: 'border-slate-500', pill: 'bg-slate-100 text-slate-700' },
  { id: 'contacted', label: 'Contacted', dot: 'bg-blue-600', bar: 'border-blue-600', pill: 'bg-blue-50 text-blue-700' },
  { id: 'in_talks', label: 'In talks', dot: 'bg-amber-600', bar: 'border-amber-600', pill: 'bg-amber-50 text-amber-800' },
  { id: 'committed', label: 'Committed', dot: 'bg-violet-600', bar: 'border-violet-600', pill: 'bg-violet-50 text-violet-700' },
  { id: 'received', label: 'Received', dot: 'bg-brand-600', bar: 'border-brand-600', pill: 'bg-brand-50 text-brand-700' },
  { id: 'declined', label: 'Declined', dot: 'bg-red-500', bar: 'border-red-500', pill: 'bg-red-50 text-red-700' },
  { id: 'not_now', label: 'Not now', dot: 'bg-gray-400', bar: 'border-gray-400', pill: 'bg-gray-100 text-gray-600' },
];

export const ACTIVE_STAGES: Stage[] = ['prospect', 'contacted', 'in_talks', 'committed', 'received'];

export const stageInfo = (s: Stage) => STAGES.find((x) => x.id === s)!;

export const PARTNERSHIP_STAGES: { id: PartnershipStage; label: string; dot: string }[] = [
  { id: 'in_talks', label: 'In talks', dot: 'bg-amber-600' },
  { id: 'committed', label: 'Committed', dot: 'bg-violet-600' },
  { id: 'received', label: 'Received', dot: 'bg-brand-600' },
  { id: 'declined', label: 'Declined', dot: 'bg-red-500' },
];

export const INDUSTRIES = [
  'Technology',
  'Consumer goods',
  'Food & beverage',
  'Finance',
  'Insurance',
  'Telecommunications',
  'Automotive',
  'Healthcare',
  'Energy',
  'Retail',
  'Consulting',
  'Nonprofit',
  'Other',
];

export const INTERACTION_TYPES = [
  { id: 'email', label: 'Email' },
  { id: 'call', label: 'Call' },
  { id: 'meeting', label: 'Meeting' },
  { id: 'career_fair', label: 'Career fair' },
  { id: 'other', label: 'Other' },
] as const;

/** Parses CSV text into rows keyed by lower-cased header. Handles quoted cells. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const clean = rows.filter((r) => r.some((c) => c.trim()));
  if (clean.length < 2) return [];
  const headers = clean[0].map((h) => h.trim().toLowerCase());
  return clean.slice(1).map((r) => Object.fromEntries(headers.map((h, i) => [h, (r[i] ?? '').trim()])));
}
