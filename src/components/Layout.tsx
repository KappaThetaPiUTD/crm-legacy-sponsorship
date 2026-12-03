import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  Home, Building2, GitBranch, Sparkles, CheckCircle2, History,
  Users, Settings, Bell, HelpCircle, ChevronDown, Clock, LogOut,
} from 'lucide-react'
import { org } from '../data/mock'
import { useStore } from '../store/context'
import { dueInfo, dueStyle } from '../lib/format'
import { Modal } from './ui'
import { LogoMark } from './Logo'
import AddCompanyModal from './AddCompanyModal'
import DraftEmailModal from './DraftEmailModal'
import { useAuth } from '../auth/context'
import { initials } from '../lib/format'

function NavItem({ to, label, icon: Icon, count }: { to: string; label: string; icon: typeof Home; count?: number }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
          isActive
            ? 'bg-[var(--color-sidebar-active)] text-white border-l-2 border-green-500'
            : 'text-slate-300 hover:bg-white/5 hover:text-white'
        }`
      }
    >
      <Icon size={18} />
      <span className="flex-1">{label}</span>
      {count !== undefined && (
        <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-slate-300">{count}</span>
      )}
    </NavLink>
  )
}

export default function Layout() {
  const { data, stats, currentUser, addCompanyOpen, draft, openDraft, live, syncError, clearSyncError } = useStore()
  const [bellOpen, setBellOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const { signOut, session } = useAuth()
  const navigate = useNavigate()

  const displayName = live ? (currentUser.name !== 'You' ? currentUser.name : session?.user.email ?? 'You') : currentUser.name
  const subtitle = live ? currentUser.title : `${currentUser.role} · Demo data`

  const handleSignOut = async () => {
    await signOut()
    navigate('/login', { replace: true })
  }

  const myOpen = data.followUps
    .filter((f) => !f.done && f.assigneeId === currentUser.id)
    .sort((a, b) => a.dueOn.localeCompare(b.dueOn))
  const urgent = myOpen.filter((f) => ['overdue', 'today', 'tomorrow'].includes(dueInfo(f.dueOn).tone))
  const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? ''

  const workspace = [
    { to: '/', label: 'Dashboard', icon: Home },
    { to: '/companies', label: 'Companies', icon: Building2 },
    { to: '/pipeline', label: 'Pipeline', icon: GitBranch, count: stats.activeRequests },
    { to: '/partnerships', label: 'Partnerships', icon: Sparkles, count: stats.partnerships.length },
    { to: '/follow-ups', label: 'Follow-ups', icon: CheckCircle2, count: myOpen.length },
    { to: '/activity', label: 'Activity', icon: History },
  ]
  const organization = [
    { to: '/members', label: 'Members', icon: Users },
    { to: '/settings', label: 'Settings', icon: Settings },
  ]

  return (
    <div className="flex min-h-screen bg-white text-slate-900">
      <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col overflow-y-auto bg-[var(--color-sidebar)] px-4 py-6">
        <Link to="/" className="mb-6 flex items-center gap-2 px-2 text-white">
          <LogoMark className="text-green-500" size={26} />
          <span className="text-xl font-semibold">Evergreen</span>
        </Link>

        <Link to="/settings" className="mb-6 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3 text-left hover:bg-white/10">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-700 text-xs font-bold text-white">
            {org.initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium text-white">{data.orgName}</span>
            <span className="block text-xs text-slate-400">{org.type}</span>
          </span>
          <ChevronDown size={16} className="text-slate-400" />
        </Link>

        <p className="mb-2 px-3 text-xs font-medium tracking-wider text-slate-500">WORKSPACE</p>
        <nav className="mb-6 flex flex-col gap-1">
          {workspace.map((item) => <NavItem key={item.to} {...item} />)}
        </nav>

        <p className="mb-2 px-3 text-xs font-medium tracking-wider text-slate-500">ORGANIZATION</p>
        <nav className="flex flex-col gap-1">
          {organization.map((item) => <NavItem key={item.to} {...item} />)}
        </nav>

        <div className="mt-auto pt-6">
          <div className="mb-4 rounded-xl border border-white/10 bg-white/5 p-4">
            <span className="mb-3 flex h-8 w-8 items-center justify-center rounded-lg bg-green-900/60 text-green-400">
              <Sparkles size={16} />
            </span>
            <p className="text-sm font-semibold text-white">Need a head start?</p>
            <p className="mt-1 text-xs text-slate-400">Generate a personalized sponsor email in seconds.</p>
            <button onClick={() => openDraft(null)} className="mt-3 text-xs font-medium text-green-400 hover:text-green-300">
              Draft
            </button>
          </div>
          <div className="flex items-center gap-3 border-t border-white/10 px-2 pt-4">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-700">
              {initials(displayName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium text-white">{displayName}</span>
              <span className="block truncate text-xs text-slate-400">{subtitle}</span>
            </span>
            <button onClick={handleSignOut} aria-label="Sign out" title="Sign out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="relative flex h-16 items-center justify-end gap-4 border-b border-slate-200 px-8">
          <button aria-label="Notifications" onClick={() => setBellOpen((o) => !o)} className="relative text-slate-500 hover:text-slate-900">
            <Bell size={20} />
            {urgent.length > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">
                {urgent.length}
              </span>
            )}
          </button>
          <button aria-label="Help" onClick={() => setHelpOpen(true)} className="text-slate-500 hover:text-slate-900"><HelpCircle size={20} /></button>

          {bellOpen && (
            <div className="absolute right-8 top-14 z-40 w-80 rounded-xl border border-slate-200 bg-white shadow-xl">
              <p className="border-b border-slate-100 px-4 py-3 text-xs font-semibold">Due soon</p>
              {urgent.length === 0 ? (
                <p className="px-4 py-6 text-center text-xs text-slate-500">You're all caught up.</p>
              ) : (
                <ul>
                  {urgent.map((f) => {
                    const due = dueInfo(f.dueOn)
                    return (
                      <li key={f.id} className="border-b border-slate-100 px-4 py-3 last:border-0">
                        <p className="text-xs font-semibold">{companyName(f.companyId)}</p>
                        <p className="text-xs text-slate-500">{f.task}</p>
                        <span className={`mt-1.5 inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] ${dueStyle[due.tone]}`}>
                          <Clock size={11} /> {due.label}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              )}
              <Link to="/follow-ups" onClick={() => setBellOpen(false)} className="block rounded-b-xl bg-slate-50 py-2.5 text-center text-xs font-medium text-green-700 hover:text-green-800">
                Open follow-ups
              </Link>
            </div>
          )}
        </header>
        {syncError && (
          <div role="alert" className="flex items-center justify-between gap-4 border-b border-red-200 bg-red-50 px-8 py-2.5 text-xs text-red-800">
            <span>{syncError}</span>
            <button className="font-medium underline" onClick={clearSyncError}>Dismiss</button>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl flex-1 px-8 py-10" onMouseDown={() => setBellOpen(false)}>
          <Outlet />
        </main>
      </div>

      {addCompanyOpen && <AddCompanyModal />}
      {draft && <DraftEmailModal key={`${draft.companyId}-${draft.kind}`} />}
      {helpOpen && (
        <Modal title="How Evergreen works" onClose={() => setHelpOpen(false)}>
          <ul className="space-y-3 text-sm text-slate-600">
            <li><b className="text-slate-900">Companies</b> are permanent records. Archive them instead of deleting, so history is never lost.</li>
            <li><b className="text-slate-900">Pipeline</b>: drag a request card to move it from Prospect to Received. The dashboard updates instantly.</li>
            <li><b className="text-slate-900">Follow-ups</b> keep leads warm. Check one off when it's done.</li>
            <li><b className="text-slate-900">Activity</b> records every change, so the next officer can see what happened.</li>
            <li className="text-xs text-slate-500">{live ? 'Your workspace is saved in Supabase, so changes appear for everyone in it.' : 'This demo runs on sample data saved in your browser. Reset it anytime from Settings.'}</li>
          </ul>
        </Modal>
      )}
    </div>
  )
}
