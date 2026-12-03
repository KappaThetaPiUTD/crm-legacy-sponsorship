import { TODAY } from '../data/mock'
import type { Stage, Tier } from '../data/mock'

export const usd = (n: number) => `$${Math.round(n).toLocaleString()}`

export const initials = (name: string) => {
  const words = name.replace(/['’]/g, '').replace(/[^A-Za-z0-9 ]/g, ' ').split(' ').filter(Boolean)
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return words.slice(0, 2).map((w) => w[0].toUpperCase()).join('')
}

// Dates are stored as YYYY-MM-DD and read as local dates (no time zone shift).
export const parseDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
  return new Date(y, m - 1, d)
}

export const toIso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const addDays = (iso: string, days: number) => {
  const d = parseDate(iso)
  d.setDate(d.getDate() + days)
  return toIso(d)
}

export const daysBetween = (fromIso: string, toIsoDate: string) =>
  Math.round((parseDate(toIsoDate).getTime() - parseDate(fromIso).getTime()) / 86400000)

export const fmtDate = (iso: string, opts: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' }) =>
  parseDate(iso).toLocaleDateString('en-US', opts)

export const fmtDateTime = (iso: string) => {
  const d = new Date(iso)
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
}

// The current local date and time as an ISO-style string (no time zone shift).
export const nowIso = () => {
  const d = new Date()
  return `${toIso(d)}T${d.toTimeString().slice(0, 8)}`
}

export type DueTone = 'overdue' | 'today' | 'tomorrow' | 'later' | 'done'

export function dueInfo(dueOn: string, done = false): { label: string; tone: DueTone } {
  if (done) return { label: 'Done', tone: 'done' }
  const diff = daysBetween(TODAY, dueOn)
  if (diff < 0) return { label: `Overdue · ${fmtDate(dueOn)}`, tone: 'overdue' }
  if (diff === 0) return { label: 'Due today', tone: 'today' }
  if (diff === 1) return { label: 'Due tomorrow', tone: 'tomorrow' }
  return { label: fmtDate(dueOn, { weekday: 'short', month: 'short', day: 'numeric' }), tone: 'later' }
}

export const dueStyle: Record<DueTone, string> = {
  overdue: 'bg-red-100 text-red-700',
  today: 'bg-red-50 text-red-600',
  tomorrow: 'bg-amber-50 text-amber-700',
  later: 'bg-slate-100 text-slate-500',
  done: 'bg-green-50 text-green-700',
}

export const stages: { id: Stage; label: string; color: string }[] = [
  { id: 'prospect', label: 'Prospect', color: '#64748b' },
  { id: 'contacted', label: 'Contacted', color: '#2563eb' },
  { id: 'in_talks', label: 'In talks', color: '#d97706' },
  { id: 'committed', label: 'Committed', color: '#7c3aed' },
  { id: 'received', label: 'Received', color: '#16a34a' },
]

export const stageMeta = (id: Stage) => stages.find((s) => s.id === id) ?? stages[0]

export const tiers: { id: Tier; label: string }[] = [
  { id: 'unknown', label: 'Unknown' },
  { id: 'bronze', label: 'Bronze' },
  { id: 'silver', label: 'Silver' },
  { id: 'gold', label: 'Gold' },
  { id: 'partner', label: 'Partner' },
]

export const tierLabel = (t: Tier) => tiers.find((x) => x.id === t)?.label ?? 'Unknown'

export const btnPrimary =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--color-sidebar)] px-4 py-2 text-xs font-medium text-white hover:bg-black disabled:opacity-50'
export const btnSecondary =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50'
// inputBase has no width, for inputs sized by their layout; inputClass fills its container.
export const inputBase =
  'rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-green-600 focus:ring-2 focus:ring-green-600/15'
export const inputClass = `${inputBase} w-full`
export const linkClass = 'flex items-center gap-1 text-xs font-medium text-green-700 hover:text-green-800'

const csvCell = (v: string | number | boolean | null | undefined) => {
  const s = v === null || v === undefined ? '' : String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function downloadCsv(filename: string, rows: (string | number | boolean | null | undefined)[][]) {
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
