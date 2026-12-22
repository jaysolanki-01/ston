import React, { useMemo, useState } from 'react';
import { Plus, Clock, GripVertical } from 'lucide-react';
import { PipelineStage } from '../../types';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { localDateStr } from '../../utils/dates';
import { STAGES } from '../../utils/stages';
import { LeadDrawer } from '../leads/LeadDrawer';

interface PipelineKanbanProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
}

const initials = (name: string) =>
  (name || '?').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();

const PRIORITY_DOT: Record<string, string> = {
  URGENT: 'bg-red-500',
  HIGH: 'bg-amber-500',
  MEDIUM: 'bg-blue-400',
  LOW: 'bg-slate-300',
};

export const PipelineKanban: React.FC<PipelineKanbanProps> = ({ onSelectLead, onAddLead }) => {
  const { accessibleLeads, updateLeadStage } = useCRMData();
  const { isAdmin } = useAuth();

  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<PipelineStage | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const todayStr = localDateStr();

  const columns = useMemo(
    () =>
      STAGES.map((s) => {
        const leads = accessibleLeads.filter((l) => l.stage === s.key);
        return {
          ...s,
          leads,
          total: leads.reduce((a, l) => a + (l.dealValue || 0), 0),
          weighted: leads.reduce((a, l) => a + (l.dealValue || 0) * ((l.probability || 0) / 100), 0),
        };
      }),
    [accessibleLeads]
  );

  const open = columns.filter((c) => c.key !== 'WON' && c.key !== 'LOST');
  const openTotal = open.reduce((a, c) => a + c.total, 0);
  const openWeighted = open.reduce((a, c) => a + c.weighted, 0);
  const openCount = open.reduce((a, c) => a + c.leads.length, 0);

  const drop = (e: React.DragEvent, stage: PipelineStage) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('leadId') || draggedId;
    if (id) updateLeadStage(id, stage);
    setDraggedId(null);
    setOverStage(null);
  };

  const drawerLead = drawerId ? accessibleLeads.find((l) => l.id === drawerId) ?? null : null;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title text-2xl">Pipeline</h1>
          <p className="page-description">
            {openCount} open deals · <span className="font-semibold text-ink">{formatCurrency(openTotal)}</span>
            {' '}· weighted <span className="font-semibold text-ink">{formatCurrency(Math.round(openWeighted))}</span>
          </p>
        </div>
        <button onClick={onAddLead} className="btn btn-primary btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4" aria-hidden="true" /> Add Lead
        </button>
      </div>

      <p className="text-xs text-slate-600">
        Drag cards between stages, or use the <span className="font-semibold">Move to</span> menu on a card (works on touch and keyboard).
      </p>

      {/* Board */}
      <div className="relative flex gap-3 overflow-x-auto pb-6 pt-1 snap-x snap-mandatory md:snap-none -mx-4 px-4 sm:mx-0 sm:px-0">
        {columns.map((col) => {
          const isOver = overStage === col.key && draggedId !== null;
          return (
            <section
              key={col.key}
              aria-label={`${col.label}, ${col.leads.length} deals`}
              onDragOver={(e) => { e.preventDefault(); if (overStage !== col.key) setOverStage(col.key); }}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOverStage(null); }}
              onDrop={(e) => drop(e, col.key)}
              className={`w-72 shrink-0 snap-start flex flex-col rounded-xl border max-h-[calc(100vh-230px)] transition-colors ${
                isOver ? 'border-brand bg-brand-light/50' : 'border-line bg-slate-100/60'
              }`}
            >
              {/* Column header */}
              <div className="px-3 pt-3 pb-2.5 bg-white rounded-t-xl border-b border-line">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} aria-hidden="true" />
                    {col.label}
                  </h2>
                  <span className="text-xs font-semibold text-slate-700 bg-slate-100 rounded-full px-2 py-0.5 tabular-nums">
                    {col.leads.length}
                  </span>
                </div>
                <div className="mt-1 flex items-baseline justify-between text-xs">
                  <span className="font-semibold text-ink">{formatCurrency(col.total)}</span>
                  {col.key !== 'WON' && col.key !== 'LOST' && col.total > 0 && (
                    <span className="text-slate-600">weighted {formatCurrency(Math.round(col.weighted))}</span>
                  )}
                </div>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {col.leads.length === 0 ? (
                  <div className="h-20 border border-dashed border-slate-300 rounded-lg flex items-center justify-center text-xs text-slate-600">
                    Drop a deal here
                  </div>
                ) : (
                  col.leads.map((lead) => {
                    const overdue = !!lead.nextFollowUpDate && lead.nextFollowUpDate < todayStr && col.key !== 'WON' && col.key !== 'LOST';
                    return (
                      <article
                        key={lead.id}
                        draggable
                        onDragStart={(e) => { e.dataTransfer.setData('leadId', lead.id); setDraggedId(lead.id); }}
                        onDragEnd={() => { setDraggedId(null); setOverStage(null); }}
                        className={`group rounded-lg border bg-white p-3 shadow-xs hover:shadow-md hover:border-slate-300 transition-all ${
                          draggedId === lead.id ? 'opacity-40' : ''
                        } border-line`}
                      >
                        <div className="flex items-start gap-2">
                          <GripVertical className="w-4 h-4 text-slate-300 group-hover:text-slate-500 shrink-0 mt-0.5 cursor-grab" aria-hidden="true" />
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
                          <span className="text-sm font-semibold text-ink">{formatCurrency(lead.dealValue, lead.currency)}</span>
                          <span className="text-xs font-semibold text-brand tabular-nums">{lead.probability}%</span>
                        </div>
                        <div className="mt-1.5 h-1 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                          <div className={`h-full rounded-full ${col.dot}`} style={{ width: `${Math.min(100, lead.probability || 0)}%` }} />
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {isAdmin && (
                              <span
                                title={lead.ownerName}
                                className="w-5 h-5 rounded-full bg-brand-light text-brand text-[10px] font-bold flex items-center justify-center shrink-0"
                              >
                                <span aria-hidden="true">{initials(lead.ownerName)}</span>
                                <span className="sr-only">Owner {lead.ownerName}</span>
                              </span>
                            )}
                            {lead.nextFollowUpDate && (
                              <span className={`inline-flex items-center gap-1 text-xs truncate ${overdue ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                                <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                                {lead.nextFollowUpDate === todayStr ? 'Today' : formatDate(lead.nextFollowUpDate)}
                                {overdue && <span className="sr-only"> (overdue)</span>}
                              </span>
                            )}
                          </div>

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
                        </div>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>

      <LeadDrawer
        lead={drawerLead}
        onClose={() => setDrawerId(null)}
        onOpenFull={(id) => { setDrawerId(null); onSelectLead(id); }}
      />
    </div>
  );
};
