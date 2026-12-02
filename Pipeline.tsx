import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { ArrowUpDown, Columns3, Plus, Table2 } from 'lucide-react';
import { useStore } from '../lib/store';
import type { SponsorshipRequest, Stage } from '../lib/types';
import { ACTIVE_STAGES, money, relativeDay, semesterOf, semesterOptions, STAGES, stageInfo } from '../lib/format';
import { memberName } from '../lib/selectors';
import { Card, CompanyAvatar, EmptyState, PageHeader, StagePill } from '../components/ui';
import { RequestForm } from '../components/forms';

function cardAmount(r: SponsorshipRequest) {
  return r.stage === 'received' ? r.receivedAmount ?? r.askAmount : r.stage === 'committed' ? r.committedAmount ?? r.askAmount : r.askAmount;
}

function RequestCard({ r, onOpen, dragging, disabled }: { r: SponsorshipRequest; onOpen?: () => void; dragging?: boolean; disabled?: boolean }) {
  const { data, companyName } = useStore();
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: r.id, disabled });
  const s = stageInfo(r.stage);
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      className={`rounded-xl border border-gray-200 border-l-4 bg-white p-4 shadow-card transition ${s.bar} ${
        disabled ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'
      } ${isDragging && !dragging ? 'opacity-30' : ''} ${dragging ? 'rotate-2 shadow-xl' : 'hover:shadow-md'}`}
    >
      <CompanyAvatar name={companyName(r.companyId)} size="sm" />
      <p className="mt-3 font-semibold">{companyName(r.companyId)}</p>
      <p className="text-xs text-gray-500">{r.purpose}</p>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-sm font-semibold">{money(cardAmount(r))}</span>
        <span className="text-xs text-gray-500">{memberName(data, r.ownerId)}</span>
      </div>
    </div>
  );
}

function Column({ stage, items, onOpen, canDrag, onAdd }: { stage: Stage; items: SponsorshipRequest[]; onOpen: (r: SponsorshipRequest) => void; canDrag: boolean; onAdd?: () => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const s = stageInfo(stage);
  const total = items.reduce((sum, r) => sum + cardAmount(r), 0);
  return (
    <div className={`flex w-72 shrink-0 flex-col rounded-2xl border-t-4 bg-gray-100/70 ${s.bar} ${isOver ? 'ring-2 ring-brand-500/40' : ''}`}>
      <div className="flex items-center justify-between px-4 py-3">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <span className={`h-2 w-2 rounded-full ${s.dot}`} />
          {s.label}
        </span>
        <span className="rounded-full bg-white px-2 py-0.5 text-xs text-gray-600">{items.length}</span>
      </div>
      <p className="-mt-2 px-4 pb-2 text-xs text-gray-500">{money(total)}</p>
      <div ref={setNodeRef} className="flex min-h-[120px] flex-1 flex-col gap-3 px-3 pb-3">
        {items.map((r) => (
          <RequestCard key={r.id} r={r} onOpen={() => onOpen(r)} disabled={!canDrag} />
        ))}
        {items.length === 0 && <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-gray-200 py-6 text-xs text-gray-500">Drop here</div>}
        {onAdd && (
          <button onClick={onAdd} className="flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-medium text-gray-500 hover:bg-white hover:text-gray-800">
            <Plus size={14} /> Add
          </button>
        )}
      </div>
    </div>
  );
}

type SortKey = 'company' | 'purpose' | 'stage' | 'ask' | 'committed' | 'received' | 'owner' | 'updated';

export default function Pipeline() {
  const { data, session, can, actions, companyName } = useStore();
  const [view, setView] = useState<'board' | 'table'>('board');
  const [semester, setSemester] = useState(semesterOf());
  const [owner, setOwner] = useState<'all' | 'mine'>('all');
  const [showClosed, setShowClosed] = useState(false);
  const [editing, setEditing] = useState<SponsorshipRequest | null>(null);
  const [creating, setCreating] = useState<Stage | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'updated', dir: -1 });

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }));

  const requests = useMemo(
    () => data.requests.filter((r) => (semester === 'all' || r.semester === semester) && (owner === 'all' || r.ownerId === session?.userId)),
    [data.requests, semester, owner, session],
  );

  const stages: Stage[] = showClosed ? [...ACTIVE_STAGES, 'declined', 'not_now'] : ACTIVE_STAGES;
  const byStage = (s: Stage) => requests.filter((r) => r.stage === s).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const active = activeId ? data.requests.find((r) => r.id === activeId) : undefined;
  const potential = requests.filter((r) => ACTIVE_STAGES.includes(r.stage)).reduce((s, r) => s + cardAmount(r), 0);

  const onDragStart = (e: DragStartEvent) => setActiveId(String(e.active.id));
  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (e.over) actions.moveRequest(String(e.active.id), e.over.id as Stage);
  };

  const stageOrder = (s: Stage) => STAGES.findIndex((x) => x.id === s);
  const sorted = [...requests].sort((a, b) => {
    const d = sort.dir;
    switch (sort.key) {
      case 'company':
        return companyName(a.companyId).localeCompare(companyName(b.companyId)) * d;
      case 'purpose':
        return a.purpose.localeCompare(b.purpose) * d;
      case 'stage':
        return (stageOrder(a.stage) - stageOrder(b.stage)) * d;
      case 'ask':
        return (a.askAmount - b.askAmount) * d;
      case 'committed':
        return ((a.committedAmount ?? 0) - (b.committedAmount ?? 0)) * d;
      case 'received':
        return ((a.receivedAmount ?? 0) - (b.receivedAmount ?? 0)) * d;
      case 'owner':
        return memberName(data, a.ownerId).localeCompare(memberName(data, b.ownerId)) * d;
      case 'updated':
        return a.updatedAt.localeCompare(b.updatedAt) * d;
    }
  });
  const toggleSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : 1 }));
  const Th = ({ k, children, right }: { k: SortKey; children: string; right?: boolean }) => (
    <th className={`th whitespace-nowrap ${right ? 'text-right' : ''}`}>
      <button onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 uppercase hover:text-gray-800">
        {children} <ArrowUpDown size={12} className={sort.key === k ? 'text-gray-800' : 'text-gray-300'} />
      </button>
    </th>
  );

  return (
    <div>
      <PageHeader
        title="Sponsorship pipeline"
        subtitle={`Move requests forward from first outreach to payment. ${requests.length} requests · ${money(potential)} in play.`}
        action={
          can.edit && (
            <button className="btn-primary" onClick={() => setCreating('prospect')}>
              <Plus size={16} /> New request
            </button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex rounded-xl border border-gray-200 bg-white p-1">
          {(
            [
              { id: 'board', label: 'Board', icon: Columns3 },
              { id: 'table', label: 'Table', icon: Table2 },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setView(id)} className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${view === id ? 'bg-ink-900 text-white' : 'text-gray-600'}`}>
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        <select className="input w-auto" value={semester} onChange={(e) => setSemester(e.target.value)} aria-label="Semester">
          {semesterOptions().map((s) => (
            <option key={s}>{s}</option>
          ))}
          <option value="all">All semesters</option>
        </select>
        <select className="input w-auto" value={owner} onChange={(e) => setOwner(e.target.value as 'all' | 'mine')} aria-label="Owner">
          <option value="all">Everyone's requests</option>
          <option value="mine">My requests</option>
        </select>
        {view === 'board' && (
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
            Show declined & not now
          </label>
        )}
        {!can.edit && <span className="text-xs text-gray-500">View only. Ask an admin for edit access.</span>}
      </div>

      {view === 'board' ? (
        <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setActiveId(null)}>
          <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-6 sm:px-6">
            <div className="flex gap-4">
              {stages.map((s) => (
                <Column key={s} stage={s} items={byStage(s)} onOpen={(r) => can.edit && setEditing(r)} canDrag={can.edit} onAdd={can.edit ? () => setCreating(s) : undefined} />
              ))}
            </div>
          </div>
          <DragOverlay>{active ? <RequestCard r={active} dragging /> : null}</DragOverlay>
        </DndContext>
      ) : (
        <Card>
          {sorted.length === 0 ? (
            <EmptyState title="No requests" body="Nothing matches these filters." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-gray-100">
                  <tr>
                    <Th k="company">Company</Th>
                    <Th k="purpose">Purpose</Th>
                    <Th k="stage">Stage</Th>
                    <Th k="ask" right>
                      Ask
                    </Th>
                    <Th k="committed" right>
                      Committed
                    </Th>
                    <Th k="received" right>
                      Received
                    </Th>
                    <Th k="owner">Owner</Th>
                    <Th k="updated">Updated</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {sorted.map((r) => (
                    <tr key={r.id} className={`hover:bg-gray-50 ${can.edit ? 'cursor-pointer' : ''}`} onClick={() => can.edit && setEditing(r)}>
                      <td className="td">
                        <Link to={`/companies/${r.companyId}`} onClick={(e) => e.stopPropagation()} className="flex items-center gap-2 font-semibold hover:text-brand-700">
                          <CompanyAvatar name={companyName(r.companyId)} size="sm" />
                          <span className="whitespace-nowrap">{companyName(r.companyId)}</span>
                        </Link>
                      </td>
                      <td className="td text-gray-600">{r.purpose}</td>
                      <td className="td" onClick={(e) => e.stopPropagation()}>
                        {can.edit ? (
                          <select className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs" value={r.stage} onChange={(e) => actions.moveRequest(r.id, e.target.value as Stage)} aria-label="Stage">
                            {STAGES.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StagePill stage={r.stage} />
                        )}
                      </td>
                      <td className="td text-right">{money(r.askAmount)}</td>
                      <td className="td text-right">{money(r.committedAmount)}</td>
                      <td className="td text-right font-semibold">{money(r.receivedAmount)}</td>
                      <td className="td whitespace-nowrap text-gray-600">{memberName(data, r.ownerId)}</td>
                      <td className="td whitespace-nowrap text-gray-600">{relativeDay(r.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <RequestForm open={!!editing} onClose={() => setEditing(null)} request={editing ?? undefined} />
      <RequestForm open={!!creating} onClose={() => setCreating(null)} defaultStage={creating ?? 'prospect'} />
    </div>
  );
}
