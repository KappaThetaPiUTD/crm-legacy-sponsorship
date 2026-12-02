import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  Building2,
  ChevronDown,
  CircleCheck,
  CircleHelp,
  Copy,
  History,
  House,
  LogOut,
  Menu,
  MoreHorizontal,
  Settings,
  Sparkles,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { useStore } from '../lib/store';
import { daysUntil, dueLabel, initials, semesterOf, STAGES } from '../lib/format';
import { AiEmailDraft } from './ai';
import { Field, Modal } from './ui';

export function Logo({ dark = false }: { dark?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5" aria-label="Evergreen home">
      <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden>
        <path fill={dark ? '#22c55e' : '#16a34a'} d="M16 2 6 14h6l-8 10h10v6h4v-6h10l-8-10h6z" />
      </svg>
      <span className={`text-xl font-semibold tracking-tight ${dark ? 'text-white' : 'text-ink-900'}`}>Evergreen</span>
    </Link>
  );
}

function useNavItems() {
  const { data, session } = useStore();
  const cur = semesterOf();
  const activeRequests = data.requests.filter((r) => r.semester === cur && ['prospect', 'contacted', 'in_talks', 'committed'].includes(r.stage)).length;
  const activePartnerships = data.partnerships.filter((p) => p.stage === 'in_talks' || p.stage === 'committed').length;
  const myOpen = data.followUps.filter((f) => !f.done && f.assigneeId === session?.userId).length;
  return {
    workspace: [
      { to: '/', label: 'Dashboard', icon: House, end: true },
      { to: '/companies', label: 'Companies', icon: Building2 },
      { to: '/pipeline', label: 'Pipeline', icon: Workflow, badge: activeRequests },
      { to: '/partnerships', label: 'Partnerships', icon: Sparkles, badge: activePartnerships },
      { to: '/follow-ups', label: 'Follow-ups', icon: CircleCheck, badge: myOpen },
      { to: '/activity', label: 'Activity', icon: History },
    ],
    organization: [
      { to: '/members', label: 'Members', icon: Users },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  };
}

function useClickOutside(onOutside: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOutside();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onOutside]);
  return ref;
}

type NavItem = { to: string; label: string; icon: typeof House; end?: boolean; badge?: number };

function NavSection({ title, items, onNavigate }: { title: string; items: NavItem[]; onNavigate?: () => void }) {
  return (
    <div>
      <p className="eyebrow mb-2 px-3 text-[#7d8b96]">{title}</p>
      <ul className="space-y-1">
        {items.map(({ to, label, icon: Icon, end, badge }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              onClick={onNavigate}
              className={({ isActive }) =>
                `relative flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-[#0b2a1d] text-white' : 'text-[#a9bdb5] hover:bg-white/5 hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-brand-600" aria-hidden />}
                  <Icon size={18} aria-hidden />
                  <span className="flex-1">{label}</span>
                  {!!badge && (
                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-[#a9bdb5]">
                      {badge}
                      <span className="sr-only"> open</span>
                    </span>
                  )}
                </>
              )}
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OrgSwitcher() {
  const { data } = useStore();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close);
  if (!data.org) return null;
  const orgInitials = data.org.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 3)
    .map((w) => w[0].toUpperCase())
    .join('');
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/join?code=${data.org?.inviteCode}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex w-full items-center gap-3 rounded-xl border border-white/10 bg-white/[0.04] p-3 text-left hover:bg-white/[0.07]"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-xs font-bold text-white">{orgInitials}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{data.org.name}</span>
          <span className="block text-xs text-[#8a9a95]">Student organization</span>
        </span>
        <ChevronDown size={16} className={`text-[#8a9a95] transition ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>
      {open && (
        <div role="menu" className="absolute inset-x-0 z-40 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white text-ink-900 shadow-pop">
          <div className="border-b border-gray-100 px-4 py-3">
            <p className="text-xs text-gray-500">Invite code</p>
            <p className="font-mono text-sm font-semibold">{data.org.inviteCode}</p>
          </div>
          <button role="menuitem" onClick={copyLink} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50">
            <Copy size={15} /> {copied ? 'Copied!' : 'Copy invite link'}
          </button>
          <Link role="menuitem" to="/settings" onClick={close} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50">
            <Settings size={15} /> Organization settings
          </Link>
        </div>
      )}
    </div>
  );
}

/** "Need a head start?" card → pick a company → AI email draft. */
function HeadStartCard() {
  const { data, can } = useStore();
  const [pickOpen, setPickOpen] = useState(false);
  const [companyId, setCompanyId] = useState('');
  const [draftFor, setDraftFor] = useState<string | null>(null);
  if (!can.edit) return null;
  const companies = data.companies.filter((c) => !c.archived).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <>
      <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-brand-700">
          <Sparkles size={16} aria-hidden />
        </span>
        <p className="mt-3 text-sm font-semibold text-white">Need a head start?</p>
        <p className="mt-1 text-xs leading-relaxed text-[#8a9a95]">Generate a personalized sponsor email in seconds.</p>
        <button
          onClick={() => {
            setCompanyId(companies[0]?.id ?? '');
            setPickOpen(true);
          }}
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-500 hover:text-brand-400"
        >
          Draft with AI <ArrowRight size={14} aria-hidden />
        </button>
      </div>

      <Modal open={pickOpen} onClose={() => setPickOpen(false)} title="Who are you emailing?">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!companyId) return;
            setPickOpen(false);
            setDraftFor(companyId);
          }}
          className="space-y-4"
        >
          <Field label="Company">
            <select className="input" value={companyId} onChange={(e) => setCompanyId(e.target.value)} required>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-secondary" onClick={() => setPickOpen(false)}>
              Cancel
            </button>
            <button className="btn-green">
              <Sparkles size={16} /> Draft email
            </button>
          </div>
        </form>
      </Modal>
      {draftFor && <AiEmailDraft open onClose={() => setDraftFor(null)} companyId={draftFor} initialKind="first_ask" />}
    </>
  );
}

function UserFooter() {
  const { session, membership, role, actions } = useStore();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close);
  if (!session) return null;
  return (
    <div className="relative border-t border-white/10 pt-4" ref={ref}>
      <div className="flex items-center gap-3 px-1">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-800">{initials(session.name)}</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-white">{session.name}</p>
          <p className="truncate text-xs capitalize text-[#8a9a95]">
            {membership?.title ?? role}
            {session.roleOverride && ' · preview'}
          </p>
        </div>
        <button
          onClick={() => setOpen((o) => !o)}
          className="rounded-lg p-1.5 text-[#8a9a95] hover:bg-white/10 hover:text-white"
          aria-label="Account menu"
          aria-expanded={open}
          aria-haspopup="menu"
        >
          <MoreHorizontal size={18} />
        </button>
      </div>
      {open && (
        <div role="menu" className="absolute bottom-full inset-x-0 z-40 mb-2 overflow-hidden rounded-xl border border-gray-200 bg-white text-ink-900 shadow-pop">
          <div className="border-b border-gray-100 px-4 py-3">
            <p className="text-sm font-semibold">{session.name}</p>
            <p className="truncate text-xs text-gray-500">{session.email}</p>
          </div>
          <Link role="menuitem" to="/settings" onClick={close} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-gray-50">
            <Settings size={15} /> Settings
          </Link>
          <button role="menuitem" onClick={actions.logout} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-gray-50">
            <LogOut size={15} /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { workspace, organization } = useNavItems();
  const { session, actions } = useStore();
  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto bg-ink-950 px-4 py-6">
      <div className="px-2">
        <Logo dark />
      </div>
      <OrgSwitcher />
      <nav aria-label="Main" className="space-y-6">
        <NavSection title="Workspace" items={workspace} onNavigate={onNavigate} />
        <NavSection title="Organization" items={organization} onNavigate={onNavigate} />
      </nav>
      <div className="mt-auto space-y-4">
        {session?.roleOverride && (
          <button onClick={() => actions.setRoleOverride(undefined)} className="w-full rounded-lg bg-amber-400/10 px-3 py-2 text-left text-xs text-amber-200">
            Previewing as <b className="capitalize">{session.roleOverride}</b>. Click to exit.
          </button>
        )}
        <HeadStartCard />
        <UserFooter />
      </div>
    </div>
  );
}

function NotificationBell() {
  const { data, session, companyName } = useStore();
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const ref = useClickOutside(close);
  const due = data.followUps
    .filter((f) => !f.done && f.assigneeId === session?.userId && daysUntil(f.dueDate) <= 1)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="relative rounded-full p-2 text-gray-600 hover:bg-gray-100"
        aria-label={due.length ? `Notifications: ${due.length} due soon` : 'Notifications'}
        aria-expanded={open}
      >
        <Bell size={20} />
        {due.length > 0 && <span className="absolute right-2 top-1.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white" />}
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-pop">
          <div className="border-b border-gray-100 px-4 py-3 text-sm font-semibold">Due soon</div>
          {due.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-gray-500">You're all caught up.</p>
          ) : (
            <ul className="max-h-80 divide-y divide-gray-100 overflow-y-auto">
              {due.map((f) => {
                const d = dueLabel(f.dueDate);
                return (
                  <li key={f.id}>
                    <Link to={`/companies/${f.companyId}`} onClick={close} className="block px-4 py-3 hover:bg-gray-50">
                      <p className="text-sm font-medium">{f.title}</p>
                      <p className={`text-xs ${d.tone === 'red' ? 'text-red-600' : 'text-amber-700'}`}>
                        {companyName(f.companyId)} · {d.text}
                      </p>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          <Link to="/follow-ups" onClick={close} className="block border-t border-gray-100 px-4 py-3 text-center text-sm font-semibold text-brand-700 hover:bg-gray-50">
            View all follow-ups
          </Link>
        </div>
      )}
    </div>
  );
}

const TERMS: [string, ReactNode][] = [
  ['Received', 'Money already in this semester.'],
  ['Awaiting', 'Committed but not yet paid.'],
  ['Committed', 'Received + awaiting (total promised).'],
  ['Gap to goal', 'Semester goal − received − awaiting.'],
  ['Pipeline potential', 'Total dollar value of all open requests.'],
  ['Renewal candidate', 'A past sponsor with no request or contact yet this semester.'],
  ['Partnership', 'In-kind support (food, swag, licenses) tracked separately from cash.'],
];

function HelpButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-full p-2 text-gray-600 hover:bg-gray-100" aria-label="Help: sponsorship terms">
        <CircleHelp size={20} />
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="How Evergreen works">
        <p className="text-sm font-medium text-ink-900">Every request moves through five stages:</p>
        <ol className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
          {STAGES.slice(0, 5).map((s, i) => (
            <li key={s.id} className="flex items-center gap-1.5">
              <span className={`rounded-full px-2.5 py-1 font-medium ${s.pill}`}>{s.label}</span>
              {i < 4 && <ArrowRight size={12} className="text-gray-400" aria-hidden />}
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs text-gray-500">Requests can also be marked Declined or Not now. “Not now” creates a follow-up for next semester automatically.</p>
        <dl className="mt-5 divide-y divide-gray-100 rounded-xl border border-gray-200">
          {TERMS.map(([term, def]) => (
            <div key={term} className="grid grid-cols-[130px_1fr] gap-3 px-4 py-2.5 text-sm">
              <dt className="font-medium text-ink-900">{term}</dt>
              <dd className="text-gray-600">{def}</dd>
            </div>
          ))}
        </dl>
      </Modal>
    </>
  );
}

export default function Layout() {
  const { pathname } = useLocation();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const menuBtnRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (!drawerOpen) {
      // Return focus to the menu button after the drawer closes
      if (wasOpen.current) menuBtnRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    closeBtnRef.current?.focus();
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawerOpen(false);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [drawerOpen]);

  return (
    <div className="min-h-screen lg:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-pop">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer (slides in from the left; invisible + untabbable when closed) */}
      <div className={`fixed inset-0 z-50 transition-[visibility] duration-300 lg:hidden ${drawerOpen ? 'visible' : 'invisible'}`} aria-hidden={!drawerOpen}>
        <div
          className={`absolute inset-0 bg-ink-950/60 transition-opacity duration-300 ${drawerOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={closeDrawer}
          aria-hidden
        />
        <aside
          id="mobile-menu"
          className={`absolute inset-y-0 left-0 w-72 max-w-[85%] shadow-pop transition-transform duration-300 ease-out ${drawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
        >
          <button
            ref={closeBtnRef}
            onClick={closeDrawer}
            className="absolute right-3 top-5 z-10 rounded-lg p-1.5 text-[#8a9a95] hover:bg-white/10 hover:text-white"
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
          <Sidebar onNavigate={closeDrawer} />
        </aside>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-gray-200 bg-white/95 px-4 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex items-center gap-2 lg:hidden">
            <button
              ref={menuBtnRef}
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="mobile-menu"
            >
              <Menu size={20} />
            </button>
            <Logo />
          </div>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
            <NotificationBell />
            <span className="mx-1 h-6 w-px bg-gray-200" aria-hidden />
            <HelpButton />
          </div>
        </header>

        <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-7 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
