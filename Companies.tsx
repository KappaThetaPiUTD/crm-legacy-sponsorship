import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowUpDown, Building2, Download, Plus, Search, Upload } from 'lucide-react';
import { useStore } from '../lib/store';
import { daysUntil, money, parseCsv, relativeDay } from '../lib/format';
import { companyStatus, lastContact, totalGiven } from '../lib/selectors';
import { Card, CompanyAvatar, EmptyState, Modal, PageHeader, Pill, StagePill } from '../components/ui';
import { CompanyForm } from '../components/forms';

type SortKey = 'name' | 'industry' | 'total' | 'last';

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Companies() {
  const { data, can, actions } = useStore();
  const [importOpen, setImportOpen] = useState(false);
  const [importMsg, setImportMsg] = useState('');
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [industry, setIndustry] = useState('all');
  const [sponsored, setSponsored] = useState<'all' | 'yes' | 'no'>('all');
  const [contacted, setContacted] = useState<'all' | '30' | '90' | 'never'>('all');
  const [archived, setArchived] = useState(false);
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: 'last', dir: -1 });
  const [addOpen, setAddOpen] = useState(false);

  const industries = useMemo(() => [...new Set(data.companies.map((c) => c.industry))].sort(), [data.companies]);

  const rows = useMemo(() => {
    const query = q.trim().toLowerCase();
    return data.companies
      .filter((c) => c.archived === archived)
      .map((c) => ({ company: c, total: totalGiven(data, c.id), last: lastContact(data, c.id), status: companyStatus(data, c.id) }))
      .filter(({ company, total, last }) => {
        if (query) {
          const contactHit = data.contacts.some((p) => p.companyId === company.id && p.name.toLowerCase().includes(query));
          const hit = company.name.toLowerCase().includes(query) || company.tags.some((t) => t.toLowerCase().includes(query)) || contactHit;
          if (!hit) return false;
        }
        if (industry !== 'all' && company.industry !== industry) return false;
        if (sponsored === 'yes' && total === 0) return false;
        if (sponsored === 'no' && total > 0) return false;
        if (contacted === 'never' && last) return false;
        if (contacted === '30' && (!last || daysUntil(last) < -30)) return false;
        if (contacted === '90' && last && daysUntil(last) >= -90) return false;
        return true;
      })
      .sort((a, b) => {
        const d = sort.dir;
        switch (sort.key) {
          case 'name':
            return a.company.name.localeCompare(b.company.name) * d;
          case 'industry':
            return a.company.industry.localeCompare(b.company.industry) * d;
          case 'total':
            return (a.total - b.total) * d;
          case 'last':
            return (a.last ?? '').localeCompare(b.last ?? '') * d;
        }
      });
  }, [data, q, industry, sponsored, contacted, archived, sort]);

  const toggleSort = (key: SortKey) => setSort((s) => ({ key, dir: s.key === key ? ((-s.dir) as 1 | -1) : key === 'name' || key === 'industry' ? 1 : -1 }));

  const SortTh = ({ k, children, className = '' }: { k: SortKey; children: string; className?: string }) => (
    <th className={`th ${className}`}>
      <button onClick={() => toggleSort(k)} className="inline-flex items-center gap-1 uppercase hover:text-gray-800">
        {children} <ArrowUpDown size={12} className={sort.key === k ? 'text-gray-800' : 'text-gray-300'} />
      </button>
    </th>
  );

  const exportCsv = () =>
    downloadCsv('companies.csv', [
      ['Company', 'Industry', 'Location', 'Website', 'Tags', 'Total given', 'Last contact', 'Primary contact', 'Email'],
      ...rows.map(({ company, total, last }) => {
        const p = data.contacts.find((c) => c.companyId === company.id && c.primary);
        return [company.name, company.industry, company.location ?? '', company.website ?? '', company.tags.join('; '), total, last ? last.slice(0, 10) : '', p?.name ?? '', p?.email ?? ''];
      }),
    ]);

  const filtersActive = q || industry !== 'all' || sponsored !== 'all' || contacted !== 'all';

  return (
    <div>
      <PageHeader
        title="Companies"
        subtitle="Manage every sponsor relationship in one place."
        action={
          <div className="flex gap-2">
            {can.edit && (
              <button
                className="btn-secondary"
                onClick={() => {
                  setImportMsg('');
                  setImportOpen(true);
                }}
                title="Import from CSV"
              >
                <Upload size={16} /> <span className="hidden sm:inline">Import</span>
              </button>
            )}
            <button className="btn-secondary" onClick={exportCsv} title="Export to CSV">
              <Download size={16} /> <span className="hidden sm:inline">Export</span>
            </button>
            {can.edit && (
              <button className="btn-primary" onClick={() => setAddOpen(true)}>
                <Plus size={16} /> Add company
              </button>
            )}
          </div>
        }
      />

      <Card>
        <div className="flex flex-wrap gap-3 border-b border-gray-100 p-4">
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500" aria-hidden />
            <input className="input pl-10" placeholder="Search companies, contacts, tags…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input w-auto" value={industry} onChange={(e) => setIndustry(e.target.value)} aria-label="Industry">
            <option value="all">All industries</option>
            {industries.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
          <select className="input w-auto" value={sponsored} onChange={(e) => setSponsored(e.target.value as typeof sponsored)} aria-label="Sponsored before">
            <option value="all">Any sponsor history</option>
            <option value="yes">Sponsored before</option>
            <option value="no">Never sponsored</option>
          </select>
          <select className="input w-auto" value={contacted} onChange={(e) => setContacted(e.target.value as typeof contacted)} aria-label="Last contacted">
            <option value="all">Any last contact</option>
            <option value="30">Contacted in last 30 days</option>
            <option value="90">Not contacted in 90+ days</option>
            <option value="never">Never contacted</option>
          </select>
          <label className="flex items-center gap-2 px-1 text-sm text-gray-600">
            <input type="checkbox" className="h-4 w-4 accent-brand-600" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
            Archived
          </label>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={<Building2 size={20} />}
            title={filtersActive ? 'No companies match your filters' : archived ? 'No archived companies' : 'No companies yet'}
            body={filtersActive ? 'Try clearing a filter.' : 'Add the first company your org has worked with or wants to approach.'}
            action={
              !filtersActive && !archived && can.edit ? (
                <button className="btn-primary" onClick={() => setAddOpen(true)}>
                  <Plus size={16} /> Add company
                </button>
              ) : undefined
            }
          />
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full">
                <thead className="border-b border-gray-100">
                  <tr>
                    <SortTh k="name">Company</SortTh>
                    <SortTh k="industry">Industry</SortTh>
                    <th className="th">Status</th>
                    <SortTh k="total">Total given</SortTh>
                    <SortTh k="last">Last contact</SortTh>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {rows.map(({ company, total, last, status }) => (
                    <tr key={company.id} onClick={() => navigate(`/companies/${company.id}`)} className="cursor-pointer hover:bg-gray-50">
                      <td className="td">
                        <div className="flex items-center gap-3">
                          <CompanyAvatar name={company.name} size="sm" />
                          <span className="font-semibold">{company.name}</span>
                        </div>
                      </td>
                      <td className="td text-gray-600">{company.industry}</td>
                      <td className="td">{status.stage ? <StagePill stage={status.stage} /> : <Pill tone={status.label === 'Past sponsor' ? 'green' : 'gray'}>{status.label}</Pill>}</td>
                      <td className="td font-semibold">{total ? money(total) : '—'}</td>
                      <td className="td text-gray-600">{relativeDay(last)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {/* Mobile list */}
            <ul className="divide-y divide-gray-100 md:hidden">
              {rows.map(({ company, total, last, status }) => (
                <li key={company.id} onClick={() => navigate(`/companies/${company.id}`)} className="flex cursor-pointer items-center gap-3 px-4 py-3.5">
                  <CompanyAvatar name={company.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{company.name}</p>
                    <p className="text-xs text-gray-500">
                      {company.industry} · {relativeDay(last)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold">{total ? money(total) : '—'}</p>
                    <div className="mt-1">{status.stage ? <StagePill stage={status.stage} /> : <Pill tone={status.label === 'Past sponsor' ? 'green' : 'gray'}>{status.label}</Pill>}</div>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
      <p className="mt-3 text-xs text-gray-500">
        {rows.length} compan{rows.length === 1 ? 'y' : 'ies'}
      </p>

      <Modal open={importOpen} onClose={() => setImportOpen(false)} title="Import companies from CSV">
        <p className="text-sm text-gray-600">
          Bring in an old sponsor spreadsheet. The first row must be column headers. Recognised columns:{' '}
          <code className="rounded bg-gray-100 px-1">name</code> (required), industry, website, location, tags (separated by ;), notes, contact, email, title.
        </p>
        <p className="mt-2 text-sm text-gray-600">Companies that already exist are skipped, so it's safe to import twice.</p>
        <label className="btn-secondary mt-5 cursor-pointer">
          <Upload size={16} /> Choose CSV file
          <input
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              const rows = parseCsv(await file.text());
              if (rows.length === 0) return setImportMsg('No rows found. Make sure the first line has column headers.');
              if (!('name' in rows[0] || 'company' in rows[0] || 'company name' in rows[0])) return setImportMsg('The file needs a "name" (or "company") column.');
              const added = actions.importCompanies(rows);
              setImportMsg(`Imported ${added} new compan${added === 1 ? 'y' : 'ies'}${rows.length > added ? `, skipped ${rows.length - added} duplicate or blank row${rows.length - added === 1 ? '' : 's'}` : ''}.`);
            }}
          />
        </label>
        {importMsg && (
          <p role="status" className="mt-4 rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800">
            {importMsg}
          </p>
        )}
      </Modal>

      <CompanyForm open={addOpen} onClose={() => setAddOpen(false)} onCreated={(id) => navigate(`/companies/${id}`)} />
    </div>
  );
}
