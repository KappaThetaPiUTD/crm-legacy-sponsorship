import { useState, type FormEvent } from 'react';
import { Building2, Users } from 'lucide-react';
import { useStore } from '../lib/store';
import { Logo } from '../components/Layout';

export default function Onboarding() {
  const { session, actions } = useStore();
  // Invite links look like /join?code=KTP-2026 — pre-fill the code when present
  const urlCode = new URLSearchParams(window.location.search).get('code') ?? '';
  const [mode, setMode] = useState<'create' | 'join'>(urlCode ? 'join' : 'create');
  const [orgName, setOrgName] = useState('');
  const [code, setCode] = useState(urlCode);
  const [error, setError] = useState('');

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (mode === 'create') actions.createOrg(orgName.trim());
    else if (!actions.joinOrg(code)) setError("That invite code didn't match an organization. Ask your admin for the code or link.");
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <Logo />
      <div className="card mt-8 w-full max-w-md p-6 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Hi {session?.name.split(' ')[0]} 👋</h1>
        <p className="mt-1 text-sm text-gray-500">Set up your organization or join one your officers already created.</p>

        <div className="mt-6 grid grid-cols-2 gap-3">
          {(
            [
              { id: 'create', label: 'Create an org', icon: Building2 },
              { id: 'join', label: 'Join with code', icon: Users },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setMode(id)}
              className={`flex flex-col items-center gap-2 rounded-2xl border p-4 text-sm font-medium transition ${
                mode === id ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'
              }`}
            >
              <Icon size={20} /> {label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="mt-6 space-y-4">
          {mode === 'create' ? (
            <label className="block">
              <span className="label">Organization name</span>
              <input className="input" required value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Kappa Theta Pi" />
            </label>
          ) : (
            <label className="block">
              <span className="label">Invite code</span>
              <input className="input uppercase" required value={code} onChange={(e) => setCode(e.target.value)} placeholder="KTP-2026" />
              <span className="mt-1 block text-xs text-gray-500">Demo code: KTP-2026</span>
            </label>
          )}
          {error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button className="btn-primary w-full">{mode === 'create' ? 'Create organization' : 'Join organization'}</button>
        </form>
        {mode === 'create' && <p className="mt-4 text-xs text-gray-500">Note: in this offline version, creating a new org replaces the demo data in your browser. You can restore it from Settings.</p>}
      </div>
      <button onClick={actions.logout} className="mt-6 text-sm text-gray-500 hover:text-gray-800">
        Sign out
      </button>
    </div>
  );
}
