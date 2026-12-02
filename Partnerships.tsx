import { useState } from 'react';
import { Gift, Plus } from 'lucide-react';
import { useStore } from '../lib/store';
import type { Partnership } from '../lib/types';
import { money, PARTNERSHIP_STAGES, shortDate } from '../lib/format';
import { Card, CompanyAvatar, EmptyState, PageHeader, Pill } from '../components/ui';
import { PartnershipForm } from '../components/forms';

export default function Partnerships() {
  const { data, can, companyName } = useStore();
  const [editing, setEditing] = useState<Partnership | 'new' | null>(null);
  const [showDeclined, setShowDeclined] = useState(false);

  const stages = PARTNERSHIP_STAGES.filter((s) => showDeclined || s.id !== 'declined');
  const receivedValue = data.partnerships.filter((p) => p.stage === 'received').reduce((s, p) => s + (p.estValue ?? 0), 0);
  const committedValue = data.partnerships.filter((p) => p.stage === 'committed').reduce((s, p) => s + (p.estValue ?? 0), 0);

  return (
    <div>
      <PageHeader
        title="Product partnerships"
        subtitle="Track in-kind collaborations, donated products, and services separately from cash."
        action={
          can.edit && (
            <button className="btn-primary" onClick={() => setEditing('new')}>
              <Plus size={16} /> New partnership
            </button>
          )
        }
      />

      <div className="mb-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <p className="text-xs text-gray-500">Received (est. value)</p>
          <p className="mt-1 text-xl font-semibold">{money(receivedValue)}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs text-gray-500">Committed (est. value)</p>
          <p className="mt-1 text-xl font-semibold">{money(committedValue)}</p>
        </Card>
        <label className="flex items-center gap-2 text-sm text-gray-600 sm:justify-end">
          <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={showDeclined} onChange={(e) => setShowDeclined(e.target.checked)} />
          Show declined
        </label>
      </div>

      {data.partnerships.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Gift size={20} />}
            title="No partnerships yet"
            body="Log donated food, swag, software licenses, or services here."
            action={
              can.edit && (
                <button className="btn-primary" onClick={() => setEditing('new')}>
                  <Plus size={16} /> New partnership
                </button>
              )
            }
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stages.map((s) => {
            const items = data.partnerships.filter((p) => p.stage === s.id);
            return (
              <div key={s.id}>
                <div className="mb-3 flex items-center gap-2 text-sm font-semibold">
                  <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                  {s.label}
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-normal text-gray-600">{items.length}</span>
                </div>
                <div className="space-y-3">
                  {items.map((p) => (
                    <button key={p.id} onClick={() => can.edit && setEditing(p)} className="card block w-full p-4 text-left transition hover:shadow-md" disabled={!can.edit}>
                      <div className="flex items-center gap-3">
                        <CompanyAvatar name={companyName(p.companyId)} size="sm" />
                        <div className="min-w-0">
                          <p className="truncate font-semibold">{companyName(p.companyId)}</p>
                          <p className="text-xs text-gray-500">In-kind partner</p>
                        </div>
                      </div>
                      <p className="mt-4 font-medium">{p.item}</p>
                      <div className="mt-2 flex items-center justify-between text-sm">
                        <span className="text-gray-500">Quantity</span>
                        <span className="font-medium">{p.quantity}</span>
                      </div>
                      {p.estValue != null && (
                        <div className="mt-1 flex items-center justify-between text-sm">
                          <span className="text-gray-500">Est. value</span>
                          <span className="font-medium">{money(p.estValue)}</span>
                        </div>
                      )}
                      <div className="mt-3">
                        {p.stage === 'committed' && p.expectedDate ? (
                          <Pill tone="blue">Expected {shortDate(p.expectedDate)}</Pill>
                        ) : p.stage === 'received' ? (
                          <Pill tone="green">Received{p.expectedDate ? ` ${shortDate(p.expectedDate)}` : ''}</Pill>
                        ) : (
                          <Pill>{p.notes || 'Under discussion'}</Pill>
                        )}
                      </div>
                    </button>
                  ))}
                  {items.length === 0 && <p className="rounded-xl border-2 border-dashed border-gray-200 py-6 text-center text-xs text-gray-500">None</p>}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PartnershipForm open={editing !== null} onClose={() => setEditing(null)} partnership={editing === 'new' || !editing ? undefined : editing} />
    </div>
  );
}
