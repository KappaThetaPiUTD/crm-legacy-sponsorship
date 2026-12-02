// Small reusable UI pieces used across pages. Styling follows the Evergreen Figma.
import { useEffect, useId, type ReactNode } from 'react';
import { Clock, X } from 'lucide-react';
import type { Stage } from '../lib/types';
import { dueLabel, initials, stageInfo } from '../lib/format';

const AVATAR_STYLES = [
  'bg-[#1f3a5f] text-white',
  'bg-rose-50 text-rose-700',
  'bg-blue-50 text-blue-700',
  'bg-violet-50 text-violet-700',
  'bg-amber-50 text-amber-700',
  'bg-brand-50 text-brand-700',
  'bg-slate-100 text-slate-700',
  'bg-orange-50 text-orange-700',
];

function hash(s: string) {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
}

export function CompanyAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const sz =
    size === 'sm' ? 'h-8 w-8 text-xs rounded-lg' : size === 'lg' ? 'h-14 w-14 text-base rounded-2xl' : 'h-9 w-9 text-xs rounded-lg';
  return (
    <div aria-hidden className={`${sz} ${AVATAR_STYLES[hash(name) % AVATAR_STYLES.length]} flex shrink-0 items-center justify-center font-semibold`}>
      {initials(name)}
    </div>
  );
}

export function PersonAvatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <div
      aria-hidden
      className={`flex shrink-0 items-center justify-center rounded-full bg-blue-50 font-semibold text-blue-700 ${size === 'sm' ? 'h-7 w-7 text-xs' : 'h-9 w-9 text-xs'}`}
    >
      {initials(name)}
    </div>
  );
}

export function StagePill({ stage }: { stage: Stage }) {
  const s = stageInfo(stage);
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${s.pill}`}>{s.label}</span>;
}

export type Tone = 'gray' | 'green' | 'red' | 'amber' | 'blue' | 'violet';

const TONES: Record<Tone, string> = {
  gray: 'bg-gray-100 text-gray-600',
  green: 'bg-brand-50 text-brand-700',
  red: 'bg-red-50 text-red-700',
  amber: 'bg-amber-50 text-amber-700',
  blue: 'bg-blue-50 text-blue-700',
  violet: 'bg-violet-50 text-violet-700',
};

export function Pill({ children, tone = 'gray' }: { children: ReactNode; tone?: Tone }) {
  return <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

/** Due-date chip used for follow-ups ("Due today", "Due tomorrow", "Fri, Apr 18"). */
export function DuePill({ iso, done }: { iso: string; done?: boolean }) {
  const d = dueLabel(iso);
  const style = done
    ? 'border-gray-200 bg-white text-gray-500'
    : d.tone === 'red'
      ? 'border-red-200 bg-red-50 text-red-700'
      : d.tone === 'amber'
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : 'border-gray-200 bg-gray-50 text-gray-600';
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-xs font-medium ${style}`}>
      <Clock size={12} aria-hidden />
      {done ? 'Done' : d.text}
    </span>
  );
}

/** Small colored square that holds an icon (stat cards, feature cards). */
export function IconTile({ children, tone = 'green' }: { children: ReactNode; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    green: 'bg-brand-100 text-brand-700',
    violet: 'bg-violet-100 text-violet-600',
    amber: 'bg-amber-100 text-amber-600',
    blue: 'bg-blue-100 text-blue-600',
    red: 'bg-red-100 text-red-600',
    gray: 'bg-gray-100 text-gray-600',
  };
  return <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tones[tone]}`}>{children}</span>;
}

export function PageHeader({ title, subtitle, action, eyebrow }: { title: string; subtitle?: string; action?: ReactNode; eyebrow?: string }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && (
          <p className="eyebrow mb-2 flex items-center gap-2 text-brand-700">
            <span className="h-1.5 w-1.5 rounded-full bg-brand-600" aria-hidden />
            {eyebrow}
          </p>
        )}
        <h1 className="text-[26px] font-medium tracking-tight text-ink-900">{title}</h1>
        {subtitle && <p className="mt-1 max-w-xl text-sm text-gray-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`card ${className}`}>{children}</div>;
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 px-5 pt-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-medium text-ink-900">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-gray-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function ProgressBar({ value, max, color = 'bg-brand-600', className = 'h-2' }: { value: number; max: number; color?: string; className?: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className={`w-full overflow-hidden rounded-full bg-gray-100 ${className}`}>
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-gray-100 text-gray-500">{icon}</div>}
      <p className="font-medium text-ink-900">{title}</p>
      {body && <p className="mt-1 max-w-sm text-sm text-gray-500">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Loading placeholder rows (used while real data is fetched). */
export function Skeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3 p-5" aria-label="Loading" role="status">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-4 animate-pulse rounded bg-gray-100" style={{ width: `${70 + ((i * 13) % 30)}%` }} />
      ))}
    </div>
  );
}

export function Tabs<T extends string>({ value, onChange, tabs }: { value: T; onChange: (v: T) => void; tabs: { id: T; label: string; count?: number }[] }) {
  return (
    <div role="tablist" className="flex gap-1 overflow-x-auto border-b border-gray-200 px-5">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={value === t.id}
          onClick={() => onChange(t.id)}
          className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-medium transition ${
            value === t.id ? 'border-brand-600 text-ink-900' : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          {t.label}
          {t.count != null && <span className="rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const titleId = useId();
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink-950/50 p-0 sm:items-center sm:p-4" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-white shadow-pop sm:rounded-2xl ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-100 bg-white px-5 py-4">
          <h2 id={titleId} className="text-lg font-medium">
            {title}
          </h2>
          <button onClick={onClose} className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100" aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

export function FormActions({ onCancel, submitLabel = 'Save', extra }: { onCancel: () => void; submitLabel?: string; extra?: ReactNode }) {
  return (
    <div className="mt-6 flex items-center justify-between gap-3">
      <div>{extra}</div>
      <div className="flex gap-3">
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn-primary">
          {submitLabel}
        </button>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <div className="text-sm text-gray-600">{body}</div>
      <div className="mt-6 flex justify-end gap-3">
        <button className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
        <button
          className={danger ? 'btn-danger' : 'btn-primary'}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
