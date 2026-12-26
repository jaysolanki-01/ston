import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Phone,
  MessageCircle,
  Clock,
  AlertTriangle,
  Download,
  X,
  SlidersHorizontal,
  FileText,
  ArrowUpDown,
  Users,
  SearchX,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { Lead } from '../../types';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { localDateStr } from '../../utils/dates';
import { PRIORITY_RANK, STAGES, priorityBadge, stageMeta } from '../../utils/stages';
import { EmptyState } from '../common/EmptyState';
import { QuickLogModal } from '../common/QuickLogModal';
import { usePersistentState } from '../../utils/usePersistentState';
import { LeadDrawer } from './LeadDrawer';

interface LeadsListViewProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
}

type SortKey = 'recent' | 'value' | 'priority' | 'followup' | 'company';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'recent', label: 'Recently updated' },
  { key: 'value', label: 'Deal value (high → low)' },
  { key: 'priority', label: 'Priority' },
  { key: 'followup', label: 'Next follow-up (soonest)' },
  { key: 'company', label: 'Company (A → Z)' },
];

const STATUSES = ['New Lead','Contacted','Interested','Highly Interested','Waiting for Response','Meeting Pending','Meeting Completed','Proposal Sent','Price Discussion','Negotiation','Decision Pending','Won','Lost','On Hold'];

const FilterTag: React.FC<{ label: string; onRemove: () => void }> = ({ label, onRemove }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-light text-brand border border-brand/20 pl-3 pr-1.5 py-1 text-xs font-semibold max-w-full">
    <span className="truncate">{label}</span>
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove filter ${label}`}
      className="p-0.5 rounded-full hover:bg-brand/15 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <X className="w-3 h-3" aria-hidden="true" />
    </button>
  </span>
);

export const LeadsListView: React.FC<LeadsListViewProps> = ({ onSelectLead, onAddLead }) => {
  const { accessibleLeads } = useCRMData();
  const { isAdmin, users } = useAuth();

  // Filters persist while you open leads and come back; they only clear when you cancel them.
  const [searchQuery, setSearchQuery] = usePersistentState('ston.leads.search', '');
  const [stageFilter, setStageFilter] = usePersistentState<string>('ston.leads.stage', 'ALL');
  const [statusFilter, setStatusFilter] = usePersistentState('ston.leads.status', 'ALL');
  const [priorityFilter, setPriorityFilter] = usePersistentState('ston.leads.priority', 'ALL');
  const [employeeFilter, setEmployeeFilter] = usePersistentState('ston.leads.rep', 'ALL');
  const [sortKey, setSortKey] = usePersistentState<SortKey>('ston.leads.sort', 'recent');
  const [showMore, setShowMore] = usePersistentState('ston.leads.showMore', false);

  const [drawerLeadId, setDrawerLeadId] = useState<string | null>(null);
  const [quickLog, setQuickLog] = useState<{ lead: Lead; channel: 'CALL' | 'WHATSAPP' | 'NOTE' } | null>(null);

  const todayStr = localDateStr();

  const extraFilters =
    (statusFilter !== 'ALL' ? 1 : 0) + (priorityFilter !== 'ALL' ? 1 : 0) + (employeeFilter !== 'ALL' ? 1 : 0);
  const activeFilters = extraFilters + (stageFilter !== 'ALL' ? 1 : 0) + (searchQuery.trim() ? 1 : 0);

  const resetFilters = () => {
    setSearchQuery('');
    setStageFilter('ALL');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setEmployeeFilter('ALL');
  };

  // Everything except the stage chip, so chip counts reflect the other filters.
  const baseFiltered = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const qDigits = q.replace(/\s+/g, '');
    return accessibleLeads.filter((l) => {
      if (q) {
        const hay = [l.name, l.company, l.email, l.city, l.state, l.postalCode, l.ownerName, l.requirement, l.productServiceRequired]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        const phoneHit = !!qDigits && (l.phone || '').replace(/\s+/g, '').includes(qDigits);
        if (!hay.includes(q) && !phoneHit) return false;
      }
      if (statusFilter !== 'ALL' && l.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && l.priority !== priorityFilter) return false;
      if (employeeFilter !== 'ALL' && l.ownerId !== employeeFilter) return false;
      return true;
    });
  }, [accessibleLeads, searchQuery, statusFilter, priorityFilter, employeeFilter]);

  const stageCounts = useMemo(() => {
    const m: Record<string, number> = {};
    baseFiltered.forEach((l) => { m[l.stage] = (m[l.stage] || 0) + 1; });
    return m;
  }, [baseFiltered]);

  const rows = useMemo(() => {
    const list = stageFilter === 'ALL' ? [...baseFiltered] : baseFiltered.filter((l) => l.stage === stageFilter);
    const cmp: Record<SortKey, (a: Lead, b: Lead) => number> = {
      recent: (a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''),
      value: (a, b) => (b.dealValue || 0) - (a.dealValue || 0),
      priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
      followup: (a, b) => (a.nextFollowUpDate || '9999').localeCompare(b.nextFollowUpDate || '9999'),
      company: (a, b) => a.company.localeCompare(b.company),
    };
    return list.sort(cmp[sortKey]);
  }, [baseFiltered, stageFilter, sortKey]);

  const openValue = rows
    .filter((l) => l.stage !== 'WON' && l.stage !== 'LOST')
    .reduce((a, l) => a + (l.dealValue || 0), 0);

  const leadsEmpty = accessibleLeads.length === 0;
  const firstLeadState = (
    <EmptyState
      icon={Users}
      tone="brand"
      title="No leads yet"
      description="Add your first lead to start tracking calls, meetings and deals."
      action={{ label: 'Add your first lead', onClick: onAddLead, icon: Plus }}
    />
  );
  const noMatchState = (
    <EmptyState
      icon={SearchX}
      tone="amber"
      compact
      title="No leads match your filters"
      description="Try a different search, or clear the filters to see all leads."
      action={{ label: 'Clear filters', onClick: resetFilters }}
    />
  );

  const drawerLead = drawerLeadId ? accessibleLeads.find((l) => l.id === drawerLeadId) ?? null : null;

  const handleExportCSV = () => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['Company','Contact Name','Phone','Email','City','State','Pincode','Country','Status','Priority','Stage','Deal Value','Probability','Assigned Employee'];
    const lines = rows.map((l) =>
      [l.company, l.name, l.phone, l.email, l.city, l.state, l.postalCode, l.country, l.status, l.priority, l.stage, l.dealValue, l.probability, l.ownerName]
        .map(esc)
        .join(',')
    );
    const blob = new Blob([[headers.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ston_leads_${localDateStr()}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const followUpCell = (l: Lead) => {
    if (!l.nextFollowUpDate) return <span className="text-slate-500">—</span>;
    const overdue = l.nextFollowUpDate < todayStr && l.stage !== 'WON' && l.stage !== 'LOST';
    return (
      <span className={`inline-flex items-center gap-1 text-sm ${overdue ? 'text-red-600 font-semibold' : 'text-slate-700'}`}>
        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
        {l.nextFollowUpDate === todayStr ? 'Today' : formatDate(l.nextFollowUpDate)}
        {overdue && <span className="sr-only"> (overdue)</span>}
      </span>
    );
  };

  const rowKey = (e: React.KeyboardEvent, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setDrawerLeadId(id);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title text-2xl">Leads</h1>
          <p className="page-description">
            {rows.length} of {accessibleLeads.length} leads
            {openValue > 0 && <> · open pipeline <span className="font-semibold text-ink">{formatCurrency(openValue)}</span></>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleExportCSV} className="btn btn-secondary btn-md">
            <Download className="w-4 h-4" aria-hidden="true" /> Export
          </button>
          <button onClick={onAddLead} className="btn btn-primary btn-md">
            <Plus className="w-4 h-4" aria-hidden="true" /> New Lead
          </button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="card p-3 space-y-3">
        <div className="flex flex-col md:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, contact, phone, email, city…"
              aria-label="Search leads"
              className="input input-lg pl-9"
            />
          </div>
          <div className="flex gap-2">
            <label className="relative">
              <span className="sr-only">Sort leads</span>
              <ArrowUpDown className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" aria-hidden="true" />
              <select value={sortKey} onChange={(e) => setSortKey(e.target.value as SortKey)} className="select input-lg pl-8 min-w-[190px]">
                {SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              aria-expanded={showMore}
              className={`btn btn-secondary btn-lg ${extraFilters ? 'border-brand text-brand' : ''}`}
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
              Filters{extraFilters > 0 && <span className="ml-1 rounded-full bg-brand text-white text-xs px-1.5">{extraFilters}</span>}
            </button>
          </div>
        </div>

        {showMore && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-line">
            <div>
              <label htmlFor="f-status" className="label-sm">Status</label>
              <select id="f-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select">
                <option value="ALL">All statuses</option>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="f-priority" className="label-sm">Priority</label>
              <select id="f-priority" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)} className="select">
                <option value="ALL">All priorities</option>
                <option value="URGENT">Urgent</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
                <option value="LOW">Low</option>
              </select>
            </div>
            <div>
              <label htmlFor="f-rep" className="label-sm">Assigned rep</label>
              <select id="f-rep" value={employeeFilter} onChange={(e) => setEmployeeFilter(e.target.value)} disabled={!isAdmin && users.length <= 1} className="select">
                <option value="ALL">{isAdmin ? 'All team members' : 'My leads'}</option>
                {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Stage chips with live counts */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mb-1" role="group" aria-label="Filter by stage">
          <button
            type="button"
            aria-pressed={stageFilter === 'ALL'}
            onClick={() => setStageFilter('ALL')}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              stageFilter === 'ALL' ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'
            }`}
          >
            All <span className="opacity-70">{baseFiltered.length}</span>
          </button>
          {STAGES.map((s) => {
            const on = stageFilter === s.key;
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={on}
                onClick={() => setStageFilter(on ? 'ALL' : s.key)}
                className={`shrink-0 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
                  on ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${on ? 'bg-white' : s.dot}`} aria-hidden="true" />
                {s.label} <span className="opacity-70">{stageCounts[s.key] || 0}</span>
              </button>
            );
          })}
          {activeFilters > 0 && (
            <button type="button" onClick={resetFilters} className="shrink-0 btn btn-ghost btn-sm text-slate-600">
              <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear all
            </button>
          )}
        </div>

        {/* Active filter tags: stay until you cancel them with the ✕ */}
        {(searchQuery.trim() || extraFilters > 0) && (
          <div className="flex flex-wrap items-center gap-2" aria-label="Active filters">
            {searchQuery.trim() && (
              <FilterTag label={`Search: “${searchQuery.trim()}”`} onRemove={() => setSearchQuery('')} />
            )}
            {statusFilter !== 'ALL' && <FilterTag label={`Status: ${statusFilter}`} onRemove={() => setStatusFilter('ALL')} />}
            {priorityFilter !== 'ALL' && <FilterTag label={`Priority: ${priorityFilter}`} onRemove={() => setPriorityFilter('ALL')} />}
            {employeeFilter !== 'ALL' && (
              <FilterTag
                label={`Rep: ${users.find((u) => u.id === employeeFilter)?.name || employeeFilter}`}
                onRemove={() => setEmployeeFilter('ALL')}
              />
            )}
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block table-container">
        <table className="table">
          <thead>
            <tr>
              <th scope="col">Company &amp; contact</th>
              <th scope="col">Stage</th>
              <th scope="col">Priority</th>
              <th scope="col">Deal value</th>
              <th scope="col">Next follow-up</th>
              <th scope="col">Owner</th>
              <th scope="col" className="text-right"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7}>
                  {leadsEmpty ? firstLeadState : noMatchState}
                </td>
              </tr>
            ) : (
              rows.map((lead) => {
                const sm = stageMeta(lead.stage);
                const selected = lead.id === drawerLeadId;
                return (
                  <tr
                    key={lead.id}
                    tabIndex={0}
                    onClick={() => setDrawerLeadId(lead.id)}
                    onKeyDown={(e) => rowKey(e, lead.id)}
                    aria-label={`${lead.company}, open details`}
                    className={`cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand ${selected ? 'bg-brand-light/60' : ''}`}
                  >
                    <td>
                      <div className="font-semibold text-ink">{lead.company}</div>
                      <div className="text-xs text-slate-600">{lead.name} · {lead.city}</div>
                    </td>
                    <td>
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${sm.tint}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} aria-hidden="true" />
                        {sm.label}
                      </span>
                    </td>
                    <td><span className={`badge ${priorityBadge(lead.priority)}`}>{lead.priority}</span></td>
                    <td>
                      <div className="font-semibold text-ink">{formatCurrency(lead.dealValue, lead.currency)}</div>
                      <div className="text-xs text-slate-600">{lead.probability}% likely</div>
                    </td>
                    <td>{followUpCell(lead)}</td>
                    <td className="text-sm text-slate-700">{lead.ownerName}</td>
                    <td className="text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={(e) => { e.stopPropagation(); setQuickLog({ lead, channel: 'NOTE' }); }}
                          aria-label={`Log note for ${lead.company}`}
                          className="btn btn-secondary btn-sm px-2"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <a
                          href={`tel:${lead.phone}`}
                          onClick={(e) => { e.stopPropagation(); setQuickLog({ lead, channel: 'CALL' }); }}
                          aria-label={`Call ${lead.company}`}
                          className="btn btn-secondary btn-sm px-2"
                        >
                          <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                        <a
                          href={`https://wa.me/${(lead.phone || '').replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => { e.stopPropagation(); setQuickLog({ lead, channel: 'WHATSAPP' }); }}
                          aria-label={`WhatsApp ${lead.company}`}
                          className="btn btn-secondary btn-sm px-2"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden space-y-3">
        {rows.length === 0 ? (
          <div className="card">{leadsEmpty ? firstLeadState : noMatchState}</div>
        ) : (
          rows.map((lead) => {
            const sm = stageMeta(lead.stage);
            return (
              <button
                key={lead.id}
                type="button"
                onClick={() => setDrawerLeadId(lead.id)}
                className="card-hover w-full text-left p-4 space-y-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-ink truncate">{lead.company}</div>
                    <div className="text-xs text-slate-600 truncate">{lead.name} · {lead.city}</div>
                  </div>
                  <div className="font-semibold text-sm text-ink shrink-0">{formatCurrency(lead.dealValue, lead.currency)}</div>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${sm.tint}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} aria-hidden="true" />{sm.label}
                  </span>
                  <span className={`badge ${priorityBadge(lead.priority)}`}>{lead.priority}</span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-line text-xs text-slate-600">
                  <span>{lead.ownerName}</span>
                  {followUpCell(lead)}
                </div>
              </button>
            );
          })
        )}
      </div>

      <LeadDrawer
        lead={drawerLead}
        onClose={() => setDrawerLeadId(null)}
        onOpenFull={(id) => { setDrawerLeadId(null); onSelectLead(id); }}
      />

      {quickLog && (
        <QuickLogModal lead={quickLog.lead} isOpen defaultChannel={quickLog.channel} onClose={() => setQuickLog(null)} />
      )}
    </div>
  );
};
