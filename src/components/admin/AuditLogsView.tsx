import React, { useMemo, useState } from 'react';
import { ArrowRight, Download, ScrollText, Search, SearchX, ShieldCheck, X } from 'lucide-react';
import { EmptyState } from '../common/EmptyState';
import { useCRMData } from '../../contexts/CRMDataContext';
import { isSupabaseEnabled } from '../../lib/supabase';
import { AuditLog } from '../../types';
import { timeAgo } from '../../utils/dates';

type Entity = AuditLog['entityType'];

const ENTITY: Record<Entity, { label: string; badge: string }> = {
  LEAD: { label: 'Lead', badge: 'badge-blue' },
  STATUS: { label: 'Stage', badge: 'badge-green' },
  PRICING: { label: 'Pricing', badge: 'badge-amber' },
  ASSIGNMENT: { label: 'Assignment', badge: 'badge-blue' },
  MEETING: { label: 'Meeting', badge: 'badge-slate' },
  USER: { label: 'User', badge: 'badge-red' },
  AUTH: { label: 'Sign-in', badge: 'badge-slate' },
};

const RANGES = [
  { id: 'all', label: 'All time', ms: 0 },
  { id: '24h', label: '24 hours', ms: 864e5 },
  { id: '7d', label: '7 days', ms: 7 * 864e5 },
  { id: '30d', label: '30 days', ms: 30 * 864e5 },
] as const;

const PAGE = 25;

const fullTime = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' });

/** Spreadsheet apps run text that starts with = + - @ as a formula, so neutralise it. */
const csvCell = (v: unknown) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export const AuditLogsView: React.FC = () => {
  const { auditLogs } = useCRMData();
  const [query, setQuery] = useState('');
  const [entity, setEntity] = useState<'ALL' | Entity>('ALL');
  const [who, setWho] = useState('ALL');
  const [range, setRange] = useState<(typeof RANGES)[number]['id']>('all');
  const [visible, setVisible] = useState(PAGE);

  const sorted = useMemo(() => [...auditLogs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [auditLogs]);
  const people = useMemo(() => Array.from(new Set(auditLogs.map((l) => l.userName).filter(Boolean))).sort(), [auditLogs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const span = RANGES.find((r) => r.id === range)!.ms;
    const now = Date.now();
    return sorted.filter((l) => {
      if (entity !== 'ALL' && l.entityType !== entity) return false;
      if (who !== 'ALL' && l.userName !== who) return false;
      if (span && now - new Date(l.createdAt).getTime() > span) return false;
      if (!q) return true;
      return [l.action, l.entityName, l.oldValue, l.newValue, l.details, l.userName].some((v) => (v || '').toLowerCase().includes(q));
    });
  }, [sorted, query, entity, who, range]);

  const last24 = auditLogs.filter((l) => Date.now() - new Date(l.createdAt).getTime() < 864e5).length;
  const filtersOn = query !== '' || entity !== 'ALL' || who !== 'ALL' || range !== 'all';
  const clear = () => { setQuery(''); setEntity('ALL'); setWho('ALL'); setRange('all'); setVisible(PAGE); };
  const shown = filtered.slice(0, visible);

  const exportCsv = () => {
    const head = ['Time', 'Who', 'Type', 'Action', 'Item', 'Previous', 'New', 'Details'];
    const rows = filtered.map((l) => [l.createdAt, l.userName, ENTITY[l.entityType]?.label ?? l.entityType, l.action, l.entityName, l.oldValue, l.newValue, l.details]);
    const csv = [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `ston-audit-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const change = (l: AuditLog) =>
    l.oldValue || l.newValue ? (
      <span className="inline-flex flex-wrap items-center gap-x-1.5 gap-y-0.5 tabular-nums">
        {l.oldValue && <span className="text-slate-500 line-through decoration-slate-300">{l.oldValue}</span>}
        {l.oldValue && l.newValue && <ArrowRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-label="changed to" />}
        {l.newValue && <span className="font-semibold text-ink">{l.newValue}</span>}
      </span>
    ) : (
      <span className="text-slate-500">—</span>
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Security &amp; Audit</h1>
          <p className="page-description">A record of who changed what, and when.</p>
        </div>
        <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="btn btn-secondary btn-md self-start sm:self-auto disabled:opacity-50">
          <Download className="w-4 h-4" aria-hidden="true" />
          Export {filtersOn ? 'filtered ' : ''}CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total events', value: String(auditLogs.length), sub: 'Everything recorded' },
          { label: 'Last 24 hours', value: String(last24), sub: last24 === 1 ? '1 change' : `${last24} changes` },
          { label: 'People active', value: String(people.length), sub: 'Have made changes' },
          { label: 'Latest', value: sorted[0] ? timeAgo(sorted[0].createdAt) : '—', sub: sorted[0] ? `by ${sorted[0].userName}` : 'Nothing yet' },
        ].map((c) => (
          <div key={c.label} className="card px-4 py-3">
            <div className="text-sm font-medium text-slate-600">{c.label}</div>
            <div className="text-2xl font-bold text-ink tabular-nums">{c.value}</div>
            <div className="text-xs text-slate-600 truncate">{c.sub}</div>
          </div>
        ))}
      </div>

      <p className="flex items-start gap-2 text-xs text-slate-600">
        <ShieldCheck className={`w-4 h-4 shrink-0 ${isSupabaseEnabled ? 'text-emerald-600' : 'text-amber-500'}`} aria-hidden="true" />
        {isSupabaseEnabled
          ? 'Entries are append-only in the shared database: nobody, including admins, can edit or delete them.'
          : 'This workspace is running in local mode, so entries live in this browser and are not tamper-proof.'}
      </p>

      {auditLogs.length === 0 ? (
        <div className="card">
          <EmptyState icon={ScrollText} title="No activity recorded yet" description="Stage changes, pricing edits, reassignments and sign-ins are logged here automatically." />
        </div>
      ) : (
        <div className="card overflow-hidden">
          {/* Filters */}
          <div className="flex flex-col lg:flex-row lg:items-center gap-2 p-3 border-b border-line">
            <div className="relative flex-1 lg:max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
              <label htmlFor="audit-q" className="sr-only">Search the audit trail</label>
              <input id="audit-q" type="search" value={query} onChange={(e) => { setQuery(e.target.value); setVisible(PAGE); }} placeholder="Search person, lead, action or value" className="input pl-9" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="sr-only" htmlFor="audit-type">Type</label>
              <select id="audit-type" value={entity} onChange={(e) => { setEntity(e.target.value as 'ALL' | Entity); setVisible(PAGE); }} className="select !w-auto">
                <option value="ALL">All types</option>
                {(Object.keys(ENTITY) as Entity[]).map((k) => <option key={k} value={k}>{ENTITY[k].label}</option>)}
              </select>
              <label className="sr-only" htmlFor="audit-who">Person</label>
              <select id="audit-who" value={who} onChange={(e) => { setWho(e.target.value); setVisible(PAGE); }} className="select !w-auto">
                <option value="ALL">Everyone</option>
                {people.map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
              <div role="group" aria-label="Time range" className="flex gap-0.5 p-1 bg-slate-100 rounded-lg">
                {RANGES.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    aria-pressed={range === r.id}
                    onClick={() => { setRange(r.id); setVisible(PAGE); }}
                    className={`px-2.5 py-1 text-xs rounded-md cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${range === r.id ? 'bg-white text-ink font-semibold shadow-[0_1px_2px_rgba(11,23,48,0.12)]' : 'text-slate-600 font-medium hover:text-ink'}`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
              {filtersOn && (
                <button type="button" onClick={clear} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-red-600 cursor-pointer">
                  <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear
                </button>
              )}
            </div>
            <span className="lg:ml-auto text-xs text-slate-600 tabular-nums" role="status">
              <strong className="text-ink font-semibold">{filtered.length}</strong> of {auditLogs.length} events
            </span>
          </div>

          {filtered.length === 0 ? (
            <EmptyState compact icon={SearchX} tone="amber" title="No events match" description="Try a wider time range or clear the filters." action={{ label: 'Clear filters', onClick: clear }} />
          ) : (
            <>
              <div className="overflow-x-auto relative">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 border-b border-line">
                      <th scope="col" className="px-4 py-2.5 whitespace-nowrap">When</th>
                      <th scope="col" className="px-3 py-2.5">Who</th>
                      <th scope="col" className="px-3 py-2.5">What happened</th>
                      <th scope="col" className="px-3 py-2.5 hidden md:table-cell">Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {shown.map((l) => {
                      const meta = ENTITY[l.entityType] ?? { label: l.entityType, badge: 'badge-slate' };
                      return (
                        <tr key={l.id} className="align-top hover:bg-slate-50/60">
                          <td className="px-4 py-3 whitespace-nowrap">
                            <time dateTime={l.createdAt} title={fullTime(l.createdAt)} className="block font-medium text-ink">{timeAgo(l.createdAt)}</time>
                            <span className="block text-xs text-slate-500 tabular-nums">{fullTime(l.createdAt)}</span>
                          </td>
                          <td className="px-3 py-3">
                            <span className="inline-flex items-center gap-2">
                              <span className="w-7 h-7 rounded-full bg-brand-light text-brand text-xs font-bold flex items-center justify-center shrink-0" aria-hidden="true">
                                {(l.userName || '?').replace(/\(.*?\)/g, '').trim().charAt(0).toUpperCase() || '?'}
                              </span>
                              <span className="font-medium text-ink">{l.userName || 'Unknown'}</span>
                            </span>
                          </td>
                          <td className="px-3 py-3 min-w-[12rem]">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className={`badge ${meta.badge}`}>{meta.label}</span>
                              <span className="font-medium text-ink">{l.action}</span>
                            </div>
                            {l.entityName && <div className="text-xs text-slate-600 mt-0.5">{l.entityName}</div>}
                            {l.details && <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{l.details}</div>}
                            <div className="md:hidden mt-1.5 text-sm">{change(l)}</div>
                          </td>
                          <td className="px-3 py-3 hidden md:table-cell">{change(l)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {filtered.length > visible && (
                <div className="p-3 border-t border-line text-center">
                  <button type="button" onClick={() => setVisible((v) => v + PAGE)} className="btn btn-secondary btn-sm">
                    Show {Math.min(PAGE, filtered.length - visible)} more <span className="text-slate-500 font-normal">({filtered.length - visible} left)</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
