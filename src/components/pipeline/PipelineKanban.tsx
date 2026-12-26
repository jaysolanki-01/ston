import React, { useMemo, useState } from 'react';
import { Plus, Clock, GripVertical, Search, ChevronDown, ChevronsLeftRight, KanbanSquare } from 'lucide-react';
import { Lead, PipelineStage } from '../../types';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/timezone';
import { localDateStr } from '../../utils/dates';
import { STAGES, StageMeta } from '../../utils/stages';
import { LeadDrawer } from '../leads/LeadDrawer';
import { EmptyState } from '../common/EmptyState';

interface PipelineKanbanProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
}

const initials = (name: string) =>
  (name || '?').replace(/\(.*?\)/g, '').trim().split(/\s+/).filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase() || '?';

/** "Sep 29" for this year, "Sep 29, 2027" otherwise: short enough to never truncate in a narrow card. */
const shortDate = (d: string) => {
  const dt = new Date(d + 'T00:00:00');
  const sameYear = dt.getFullYear() === new Date().getFullYear();
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', ...(sameYear ? {} : { year: 'numeric' }) }).format(dt);
};

const PRIORITY_DOT: Record<string, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-amber-500',
  MEDIUM: 'bg-blue-400',
  LOW: 'bg-slate-300',
};

const CLOSED: PipelineStage[] = ['WON', 'LOST'];

type Column = StageMeta & { leads: Lead[]; total: number; weighted: number };

export const PipelineKanban: React.FC<PipelineKanbanProps> = ({ onSelectLead, onAddLead }) => {
  const { accessibleLeads, updateLeadStage } = useCRMData();
  const { isAdmin } = useAuth();

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<PipelineStage | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [showEmpty, setShowEmpty] = useState(false);
  const [openClosed, setOpenClosed] = useState<Record<string, boolean>>({});
  const todayStr = localDateStr();

  const visibleLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return accessibleLeads;
    return accessibleLeads.filter((l) =>
      [l.company, l.name, l.city, l.ownerName].some((v) => (v || '').toLowerCase().includes(q))
    );
  }, [accessibleLeads, query]);

  const columns: Column[] = useMemo(
    () =>
      STAGES.map((s) => {
        const leads = visibleLeads.filter((l) => l.stage === s.key);
        return {
          ...s,
          leads,
          total: leads.reduce((a, l) => a + (l.dealValue || 0), 0),
          weighted: leads.reduce((a, l) => a + (l.dealValue || 0) * ((l.probability || 0) / 100), 0),
        };
      }),
    [visibleLeads]
  );

  const open = columns.filter((c) => !CLOSED.includes(c.key));
  const won = columns.find((c) => c.key === 'WON')!;
  const lost = columns.find((c) => c.key === 'LOST')!;
  const openTotal = open.reduce((a, c) => a + c.total, 0);
  const openWeighted = open.reduce((a, c) => a + c.weighted, 0);
  const openCount = open.reduce((a, c) => a + c.leads.length, 0);
  const closedCount = won.leads.length + lost.leads.length;
  const winRate = closedCount ? Math.round((won.leads.length / closedCount) * 100) : null;
  const emptyOpen = open.filter((c) => c.leads.length === 0).length;
  const dragging = draggedId !== null;

  const drop = (e: React.DragEvent, stage: PipelineStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('leadId') || draggedId;
    if (id) updateLeadStage(id, stage);
    setDraggedId(null);
    setOverStage(null);
  };

  const dropProps = (stage: PipelineStage) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (overStage !== stage) setOverStage(stage); },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverStage(null); },
    onDrop: (e: React.DragEvent) => drop(e, stage),
  });

  const drawerLead = drawerId ? accessibleLeads.find((l) => l.id === drawerId) ?? null : null;

  const renderStageSelect = (lead: Lead) => (
    <label className="shrink-0">
      <span className="sr-only">Move {lead.company} to stage</span>
      <select
        value={lead.stage}
        onChange={(e) => updateLeadStage(lead.id, e.target.value as PipelineStage)}
        className="text-xs rounded-md border border-line bg-slate-50 py-1 pl-1.5 pr-1 text-slate-700 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        aria-label={`Move ${lead.company} to stage`}
      >
        {STAGES.map((s) => (
          <option key={s.key} value={s.key}>{s.key === lead.stage ? `Stage: ${s.label}` : `Move to ${s.label}`}</option>
        ))}
      </select>
    </label>
  );

  const renderCard = (lead: Lead, col: Column) => {
    const overdue = !!lead.nextFollowUpDate && lead.nextFollowUpDate < todayStr && !CLOSED.includes(col.key);
    return (
      <article
        key={lead.id}
        draggable
        onDragStart={(e) => { e.dataTransfer.setData('leadId', lead.id); setDraggedId(lead.id); }}
        onDragEnd={() => { setDraggedId(null); setOverStage(null); }}
        className={`group rounded-lg border border-line bg-white p-3 shadow-[0_1px_2px_rgba(11,23,48,0.04)] hover:shadow-[0_4px_14px_rgba(11,23,48,0.08)] hover:border-slate-300 transition-all ${
          draggedId === lead.id ? 'opacity-40' : ''
        }`}
      >
        <div className="flex items-start gap-1.5">
          <GripVertical className="w-4 h-4 text-slate-300 group-hover:text-slate-500 shrink-0 mt-0.5 cursor-grab hidden md:block" aria-hidden="true" />
          <button
            type="button"
            onClick={() => setDrawerId(lead.id)}
            className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
          >
            <div className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full shrink-0 ${PRIORITY_DOT[lead.priority] || 'bg-slate-300'}`} aria-hidden="true" />
              <span className="sr-only">Priority {lead.priority}. </span>
              <span className="text-sm font-semibold text-ink truncate">{lead.company}</span>
            </div>
            <div className="text-xs text-slate-600 truncate mt-0.5">{lead.name}</div>
          </button>
        </div>

        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-sm font-semibold text-ink tabular-nums">{formatCurrency(lead.dealValue, lead.currency)}</span>
          <span className="text-xs font-semibold text-slate-600 tabular-nums">{lead.probability}%</span>
        </div>
        <div className="mt-1.5 h-1 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
          <div className={`h-full rounded-full ${col.dot}`} style={{ width: `${Math.min(100, lead.probability || 0)}%` }} />
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isAdmin && (
              <span title={lead.ownerName} className="w-5 h-5 rounded-full bg-brand-light text-brand text-[10px] font-bold flex items-center justify-center shrink-0">
                <span aria-hidden="true">{initials(lead.ownerName)}</span>
                <span className="sr-only">Owner {lead.ownerName}</span>
              </span>
            )}
            {lead.nextFollowUpDate && (
              <span className={`inline-flex items-center gap-1 text-xs whitespace-nowrap ${overdue ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                {lead.nextFollowUpDate === todayStr ? 'Today' : shortDate(lead.nextFollowUpDate)}
                {overdue && <span className="sr-only"> (overdue)</span>}
              </span>
            )}
          </div>
          {renderStageSelect(lead)}
        </div>
      </article>
    );
  };

  /** Slim vertical rail for an empty stage: still a drop target, expands on click. */
  const renderRail = (col: Column) => {
    const isOver = overStage === col.key && dragging;
    return (
      <section
        key={col.key}
        aria-label={`${col.label}, no deals`}
        {...dropProps(col.key)}
        className={`hidden md:flex w-14 shrink-0 flex-col items-center gap-3 rounded-xl border border-dashed py-3 transition-colors ${
          isOver ? 'border-brand bg-brand-light/60' : 'border-slate-300 bg-white/60'
        }`}
      >
        <button
          type="button"
          onClick={() => setShowEmpty(true)}
          title={`${col.label} is empty. Drop a deal here, or click to show empty stages.`}
          className="flex flex-col items-center gap-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
        >
          <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} aria-hidden="true" />
          <span className="text-xs font-semibold text-slate-500 tabular-nums">0</span>
          <span className="text-xs font-semibold text-slate-700 [writing-mode:vertical-rl] rotate-180">{col.label}</span>
        </button>
      </section>
    );
  };

  const renderColumn = (col: Column) => {
    if (col.leads.length === 0 && !showEmpty) return renderRail(col);
    const isOver = overStage === col.key && dragging;
    return (
      <section
        key={col.key}
        aria-label={`${col.label}, ${col.leads.length} deals`}
        {...dropProps(col.key)}
        className={`w-full md:w-[17.5rem] md:flex-1 md:min-w-[15rem] md:max-w-[22rem] shrink-0 flex flex-col rounded-xl border md:max-h-[calc(100vh-330px)] transition-colors ${
          isOver ? 'border-brand bg-brand-light/50' : 'border-line bg-slate-100/60'
        } ${col.leads.length === 0 ? 'hidden md:flex' : ''}`}
      >
        <div className="px-3 pt-3 pb-2.5 bg-white rounded-t-xl border-b border-line">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} aria-hidden="true" />
              {col.label}
            </h2>
            <span className="text-xs font-semibold text-slate-700 bg-slate-100 rounded-full px-2 py-0.5 tabular-nums">{col.leads.length}</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between text-xs">
            <span className="font-semibold text-ink tabular-nums">{formatCurrency(col.total)}</span>
            {col.total > 0 && <span className="text-slate-600 tabular-nums">weighted {formatCurrency(Math.round(col.weighted))}</span>}
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-2">
          {col.leads.length === 0 ? (
            <div className="h-20 border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-600">
              Drop a deal here
            </div>
          ) : (
            col.leads.map((lead) => renderCard(lead, col))
          )}
        </div>
      </section>
    );
  };

  /** Won / Lost live under the board so they are always on screen. */
  const renderClosed = (col: Column, tone: string) => {
    const isOver = overStage === col.key && dragging;
    const expanded = !!openClosed[col.key];
    return (
      <section
        key={col.key}
        aria-label={`${col.label}, ${col.leads.length} deals`}
        {...dropProps(col.key)}
        className={`rounded-xl border transition-colors ${isOver ? 'border-brand bg-brand-light/50' : `border-line ${tone}`}`}
      >
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setOpenClosed((s) => ({ ...s, [col.key]: !s[col.key] }))}
          className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          <span className="flex items-center gap-2.5 min-w-0">
            <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} aria-hidden="true" />
            <span className="text-sm font-semibold text-ink">{col.label}</span>
            <span className="text-xs font-semibold text-slate-700 bg-white/80 rounded-full px-2 py-0.5 tabular-nums">{col.leads.length}</span>
          </span>
          <span className="flex items-center gap-3">
            <span className="text-sm font-semibold text-ink tabular-nums">{formatCurrency(col.total)}</span>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
          </span>
        </button>
        {dragging && !expanded && (
          <p className="px-4 pb-3 text-xs text-slate-600">Drop here to mark as {col.label.toLowerCase()}</p>
        )}
        {expanded && (
          <div className="px-3 pb-3 space-y-2">
            {col.leads.length === 0 ? (
              <p className="text-xs text-slate-600 px-1 py-2">No {col.label.toLowerCase()} deals yet.</p>
            ) : (
              col.leads.map((lead) => (
                <div key={lead.id} className="flex items-center gap-3 rounded-lg border border-line bg-white px-3 py-2">
                  <button
                    type="button"
                    onClick={() => setDrawerId(lead.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
                  >
                    <span className="block text-sm font-semibold text-ink truncate">{lead.company}</span>
                    <span className="block text-xs text-slate-600 truncate">{lead.name}</span>
                  </button>
                  <span className="text-sm font-semibold text-ink tabular-nums">{formatCurrency(lead.dealValue, lead.currency)}</span>
                  {renderStageSelect(lead)}
                </div>
              ))
            )}
          </div>
        )}
      </section>
    );
  };

  // Funnel: share of open pipeline value per stage
  const funnel = open.filter((c) => c.total > 0);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title text-2xl">Pipeline</h1>
          <p className="page-description">Drag a deal to a new stage, or use its Move to menu (works on touch and keyboard).</p>
        </div>
        <button onClick={onAddLead} className="btn btn-primary btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4" aria-hidden="true" /> Add Lead
        </button>
      </div>

      {accessibleLeads.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={KanbanSquare}
            tone="brand"
            title="Your pipeline is empty"
            description="Deals show up here as soon as you add a lead. Drag them from New to Won as they progress."
            action={{ label: 'Add your first lead', onClick: onAddLead, icon: Plus }}
          />
        </div>
      ) : (
      <>
      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Open deals', value: String(openCount), sub: `${emptyOpen} empty stage${emptyOpen === 1 ? '' : 's'}` },
          { label: 'Open pipeline', value: formatCurrency(openTotal), sub: `weighted ${formatCurrency(Math.round(openWeighted))}` },
          { label: 'Won', value: formatCurrency(won.total), sub: `${won.leads.length} deal${won.leads.length === 1 ? '' : 's'}` },
          { label: 'Win rate', value: winRate === null ? '—' : `${winRate}%`, sub: `${closedCount} closed deal${closedCount === 1 ? '' : 's'}` },
        ].map((s) => (
          <div key={s.label} className="card px-4 py-3">
            <div className="text-xs font-medium text-slate-600">{s.label}</div>
            <div className="mt-0.5 text-xl font-bold text-ink tabular-nums">{s.value}</div>
            <div className="text-xs text-slate-600 tabular-nums">{s.sub}</div>
          </div>
        ))}
      </div>

      {funnel.length > 0 && (
        <div className="flex h-2 rounded-full overflow-hidden bg-slate-100" role="img"
          aria-label={`Open pipeline by stage: ${funnel.map((c) => `${c.label} ${formatCurrency(c.total)}`).join(', ')}`}>
          {funnel.map((c) => (
            <div key={c.key} className={c.dot} style={{ width: `${(c.total / openTotal) * 100}%` }} title={`${c.label}: ${formatCurrency(c.total)}`} />
          ))}
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
          <label htmlFor="pipeline-filter" className="sr-only">Filter deals</label>
          <input
            id="pipeline-filter"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter deals by company, contact or city"
            className="input pl-9"
          />
        </div>
        {emptyOpen > 0 && (
          <button type="button" onClick={() => setShowEmpty((v) => !v)} className="btn btn-secondary btn-md hidden md:inline-flex self-start" aria-pressed={showEmpty}>
            <ChevronsLeftRight className="w-4 h-4" aria-hidden="true" />
            {showEmpty ? 'Collapse empty stages' : `Show ${emptyOpen} empty stage${emptyOpen === 1 ? '' : 's'}`}
          </button>
        )}
        {query && (
          <span className="text-xs text-slate-600" role="status">
            {openCount + closedCount} of {accessibleLeads.length} deals match
          </span>
        )}
      </div>

      {/* Open stages: horizontal board on desktop, vertical list on phones */}
      <div className="flex flex-col md:flex-row gap-3 md:overflow-x-auto md:pb-2">
        {open.map(renderColumn)}
      </div>

      {/* Closed */}
      <div className="grid gap-3 md:grid-cols-2 items-start">
        {renderClosed(won, 'bg-emerald-50/60')}
        {renderClosed(lost, 'bg-red-50/50')}
      </div>
      </>
      )}

      <LeadDrawer
        lead={drawerLead}
        onClose={() => setDrawerId(null)}
        onOpenFull={(id) => { setDrawerId(null); onSelectLead(id); }}
      />
    </div>
  );
};
