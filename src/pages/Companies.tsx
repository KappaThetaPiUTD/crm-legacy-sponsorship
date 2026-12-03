import { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Plus, Search } from 'lucide-react'
import { useStore } from '../store/context'
import { Avatar, EmptyState, PageHeader, StageBadge } from '../components/ui'
import { btnPrimary, inputBase, inputClass, usd } from '../lib/format'

type Filter = 'all' | 'active' | 'renewal' | 'none' | 'archived'

const filters: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'In pipeline' },
  { id: 'renewal', label: 'Renewal candidates' },
  { id: 'none', label: 'No request' },
  { id: 'archived', label: 'Archived' },
]

export default function Companies() {
  const { data, stats, setAddCompanyOpen } = useStore()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const filter = (params.get('filter') as Filter) || 'all'
  const [query, setQuery] = useState('')
  const [industry, setIndustry] = useState('all')

  const renewalIds = useMemo(() => new Set(stats.renewals.map((r) => r.company.id)), [stats.renewals])
  const industries = useMemo(
    () => [...new Set(data.companies.map((c) => c.industry).filter(Boolean))].sort(),
    [data.companies],
  )

  const rows = data.companies
    .map((c) => {
      const request = data.requests.find((r) => r.companyId === c.id && r.semesterId === data.currentSemesterId)
      const past = data.pastGifts.filter((g) => g.companyId === c.id).reduce((s, g) => s + g.amount, 0)
      const totalGiven = past + (request?.stage === 'received' ? request.amount : 0)
      const contact = data.contacts.find((p) => p.companyId === c.id && p.isPrimary && p.isActive)
      return { company: c, request, totalGiven, contact }
    })
    .filter(({ company, request }) => {
      if (filter === 'archived') return !!company.archivedAt
      if (company.archivedAt) return false
      if (filter === 'active') return !!request
      if (filter === 'renewal') return renewalIds.has(company.id)
      if (filter === 'none') return !request
      return true
    })
    .filter(({ company }) => industry === 'all' || company.industry === industry)
    .filter(({ company, contact }) => {
      const q = query.trim().toLowerCase()
      if (!q) return true
      return [company.name, company.industry, company.location, contact?.name ?? ''].some((v) => v.toLowerCase().includes(q))
    })
    .sort((a, b) => a.company.name.localeCompare(b.company.name))

  return (
    <div>
      <PageHeader
        title="Companies"
        subtitle="Every sponsor relationship, in one place that outlasts officer terms."
        actions={<button className={btnPrimary} onClick={() => setAddCompanyOpen(true)}><Plus size={14} /> Add company</button>}
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setParams(f.id === 'all' ? {} : { filter: f.id })}
            className={`rounded-full px-3 py-1.5 text-xs font-medium ${
              filter === f.id ? 'bg-[var(--color-sidebar)] text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-4">
          <div className="relative min-w-60 flex-1">
            <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input className={`${inputClass} pl-9`} placeholder="Search companies or contacts…" value={query}
              onChange={(e) => setQuery(e.target.value)} aria-label="Search companies" />
          </div>
          <select className={`${inputBase} w-48`} value={industry} onChange={(e) => setIndustry(e.target.value)} aria-label="Filter by industry">
            <option value="all">All industries</option>
            {industries.map((i) => <option key={i} value={i}>{i}</option>)}
          </select>
        </div>

        {rows.length === 0 ? (
          <EmptyState title="No companies match" body="Try a different search or filter." />
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3 font-medium">Company</th>
                <th className="px-3 py-3 font-medium">Industry</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Primary contact</th>
                <th className="px-5 py-3 text-right font-medium">Total given</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ company, request, totalGiven, contact }) => (
                <tr key={company.id} onClick={() => navigate(`/companies/${company.id}`)}
                  className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-green-50/40">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={company.name} />
                      <div>
                        <p className="font-semibold text-slate-900">{company.name}</p>
                        <p className="text-[11px] text-slate-500">{company.location}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-slate-600">{company.industry || '—'}</td>
                  <td className="px-3 py-3">
                    {company.archivedAt ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">Archived</span>
                    ) : request ? (
                      <StageBadge stage={request.stage} />
                    ) : renewalIds.has(company.id) ? (
                      <span className="rounded-md bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-700">Past sponsor</span>
                    ) : (
                      <span className="text-slate-400">No request</span>
                    )}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{contact?.name ?? '—'}</td>
                  <td className="px-5 py-3 text-right font-semibold">{totalGiven ? usd(totalGiven) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <p className="mt-3 text-xs text-slate-500">{rows.length} {rows.length === 1 ? 'company' : 'companies'}</p>
    </div>
  )
}
