import { useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Database, Download, RotateCcw } from 'lucide-react'
import { isSupabaseConfigured } from '../lib/supabase'
import { semesters as seedSemesters } from '../data/mock'
import { useStore } from '../store/context'
import { Card, Field, PageHeader } from '../components/ui'
import { getTheme, setTheme, themes } from '../lib/theme'
import type { ThemeId } from '../lib/theme'
import { btnPrimary, btnSecondary, downloadCsv, fmtDate, inputClass, stageMeta, usd } from '../lib/format'

export default function Settings() {
  const { data, semester, live, setGoal, setOrgName, setSemesterName, setSemesterDates, resetDemo } = useStore()
  const [name, setName] = useState(data.orgName)
  const [goal, setGoalInput] = useState(String(semester.fundraisingGoal))
  const [saved, setSaved] = useState('')
  const [theme, setThemeChoice] = useState<ThemeId>(getTheme)
  const [semesterName, setSemesterNameInput] = useState(semester.name)
  const [dates, setDates] = useState({ startsOn: semester.startsOn, endsOn: semester.endsOn })
  const datesValid = !!dates.startsOn && !!dates.endsOn && dates.endsOn >= dates.startsOn
  const datesChanged = dates.startsOn !== semester.startsOn || dates.endsOn !== semester.endsOn

  const flash = (msg: string) => {
    setSaved(msg)
    setTimeout(() => setSaved(''), 2000)
  }

  const saveOrg = (e: FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    setOrgName(name.trim())
    flash('Organization name saved.')
  }

  const saveGoal = (e: FormEvent) => {
    e.preventDefault()
    const n = Number(goal)
    if (Number.isNaN(n) || n < 0) return
    setGoal(n)
    flash(`Goal set to ${usd(n)}.`)
  }

  const saveSemesterName = (e: FormEvent) => {
    e.preventDefault()
    if (!semesterName.trim()) return
    setSemesterName(semesterName)
    flash(live ? 'Semester saved. Requests are now filed under it.' : 'Semester name saved.')
  }

  const saveDates = (e: FormEvent) => {
    e.preventDefault()
    if (!datesValid) return
    setSemesterDates(dates.startsOn, dates.endsOn)
    flash('Semester dates saved.')
  }

  const exportAll = () => {
    const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? ''
    downloadCsv('evergreen-companies.csv', [
      ['Company', 'Industry', 'Location', 'Website', 'Tier', 'Primary contact', 'Contact email', 'Request stage', 'Request amount', 'Archived'],
      ...data.companies.map((c) => {
        const p = data.contacts.find((x) => x.companyId === c.id && x.isPrimary)
        const r = data.requests.find((x) => x.companyId === c.id && x.semesterId === data.currentSemesterId)
        return [c.name, c.industry, c.location, c.website, c.tier, p?.name, p?.email, r ? stageMeta(r.stage).label : '', r?.amount, c.archivedAt ? 'Yes' : 'No']
      }),
    ])
    downloadCsv('evergreen-follow-ups.csv', [
      ['Company', 'Task', 'Due', 'Assignee', 'Done', 'Completed on'],
      ...data.followUps.map((f) => [companyName(f.companyId), f.task, f.dueOn, data.members.find((m) => m.id === f.assigneeId)?.name, f.done ? 'Yes' : 'No', f.completedOn]),
    ])
  }

  const reset = () => {
    if (window.confirm('Reset all demo data? Every change you made will be replaced with the original sample data.')) {
      resetDemo()
      setName('Kappa Theta Pi')
      setGoalInput('20000')
      setDates({ startsOn: seedSemesters[0].startsOn, endsOn: seedSemesters[0].endsOn })
      flash('Demo data reset.')
    }
  }

  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" subtitle="Organization details, semester goal and data." />
      {saved && <p role="status" className="mb-4 rounded-lg bg-green-50 px-4 py-2.5 text-xs font-medium text-green-800">{saved}</p>}

      <div className="space-y-4">
        <Card title="Appearance" subtitle="Pick a color theme. It's saved in this browser.">
          <div role="radiogroup" aria-label="Color theme" className="flex flex-wrap gap-3 px-5 pb-5">
            {themes.map((t) => {
              const selected = theme === t.id
              return (
                <button key={t.id} type="button" role="radio" aria-checked={selected}
                  onClick={() => { setTheme(t.id); setThemeChoice(t.id); flash(`${t.name} theme on.`) }}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${selected ? 'border-green-600 bg-green-50 font-medium text-green-800' : 'border-slate-200 text-slate-700 hover:bg-slate-50'}`}>
                  <span className="flex h-5 w-5 items-center justify-center rounded-full" style={{ background: `linear-gradient(135deg, ${t.sidebar} 50%, ${t.swatch} 50%)` }}>
                    {selected && <Check size={12} className="text-white" />}
                  </span>
                  {t.name}
                </button>
              )
            })}
          </div>
        </Card>

        <Card title="Organization">
          <form onSubmit={saveOrg} className="flex items-end gap-3 px-5 pb-5">
            <div className="flex-1"><Field label="Name"><input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
            <button className={btnPrimary} disabled={!name.trim() || name.trim() === data.orgName}>Save</button>
          </form>
        </Card>

        <Card title={`${semester.name} semester`} subtitle={`${fmtDate(semester.startsOn, { month: 'long', day: 'numeric' })} – ${fmtDate(semester.endsOn, { month: 'long', day: 'numeric', year: 'numeric' })}`}>
          <form onSubmit={saveSemesterName} className="flex items-end gap-3 px-5 pb-5">
            <div className="flex-1">
              <Field label="Semester" hint={live ? 'New requests are filed under this semester. Changing it starts a fresh semester view.' : undefined}>
                <input className={inputClass} value={semesterName} onChange={(e) => setSemesterNameInput(e.target.value)} placeholder="Fall 2026" />
              </Field>
            </div>
            <button className={btnPrimary} disabled={!semesterName.trim() || semesterName.trim() === semester.name}>Save</button>
          </form>
          <form onSubmit={saveGoal} className="flex items-end gap-3 border-t border-slate-100 px-5 py-5">
            <div className="flex-1">
              <Field label="Fundraising goal" hint="The dashboard's progress bar and pace are calculated from this.">
                <input type="number" min={0} step={500} className={inputClass} value={goal} onChange={(e) => setGoalInput(e.target.value)} />
              </Field>
            </div>
            <button className={btnPrimary} disabled={goal === '' || Number(goal) === semester.fundraisingGoal}>Save</button>
          </form>
          <form onSubmit={saveDates} className="flex flex-wrap items-end gap-3 border-t border-slate-100 px-5 py-5">
            <div className="min-w-40 flex-1"><Field label="Starts"><input type="date" className={inputClass} value={dates.startsOn} onChange={(e) => setDates({ ...dates, startsOn: e.target.value })} /></Field></div>
            <div className="min-w-40 flex-1"><Field label="Ends"><input type="date" className={inputClass} value={dates.endsOn} onChange={(e) => setDates({ ...dates, endsOn: e.target.value })} /></Field></div>
            <button className={btnPrimary} disabled={!datesValid || !datesChanged}>Save dates</button>
            {!datesValid && <p className="w-full text-[11px] text-red-600">The end date must be on or after the start date.</p>}
          </form>
        </Card>

        <Card title="Data" subtitle="Export a copy, or start the demo over.">
          <div className="flex flex-wrap gap-3 px-5 pb-5">
            <button className={btnSecondary} onClick={exportAll}><Download size={14} /> Export to CSV</button>
            {!live && <button className={`${btnSecondary} text-red-600 hover:bg-red-50`} onClick={reset}><RotateCcw size={14} /> Reset demo data</button>}
          </div>
          <p className="px-5 pb-5 text-[11px] text-slate-500">
            {live ? 'Your workspace is saved in Supabase.' : 'Demo data is saved in this browser only. Reset it to start over.'}
          </p>
        </Card>

        <Card title="Database" subtitle="Accounts and data are stored in Supabase">
          <div className="space-y-2 px-5 pb-5 text-xs text-slate-600">
            <p className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${live ? 'bg-green-600' : isSupabaseConfigured ? 'bg-blue-500' : 'bg-amber-500'}`} />
              {live ? 'Signed in with a real account. Changes save to Supabase.'
                : isSupabaseConfigured ? 'Supabase is connected. Sign out and sign in with a real account to save to it.'
                  : 'Supabase isn’t set up on this computer. Add keys to .env.local.'}
            </p>
            {live && (
              <p className="flex items-start gap-2 text-[11px] text-slate-500">
                <Database size={12} className="mt-0.5 shrink-0" />
                Industry, location, website, tier, archived status, extra contacts, assignees, deliverables and semester dates are kept in this browser until the database has columns for them.
              </p>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
