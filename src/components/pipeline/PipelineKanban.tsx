import React, { useState } from 'react';
import {
  Plus,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  ChevronRight,
  TrendingUp,
  User,
} from 'lucide-react';
import { Lead, PipelineStage } from '../../types';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { DualTimeDisplay } from '../common/DualTimeDisplay';

interface PipelineKanbanProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
}

const STAGES: { key: PipelineStage; label: string; accentColor: string }[] = [
  { key: 'NEW', label: 'New', accentColor: 'border-slate-300' },
  { key: 'CONTACTED', label: 'Contacted', accentColor: 'border-blue-500' },
  { key: 'QUALIFIED', label: 'Qualified', accentColor: 'border-indigo-500' },
  { key: 'MEETING_SCHEDULED', label: 'Meeting Scheduled', accentColor: 'border-violet-500' },
  { key: 'PROPOSAL_SENT', label: 'Proposal Sent', accentColor: 'border-amber-500' },
  { key: 'NEGOTIATION', label: 'Negotiation', accentColor: 'border-emerald-500' },
  { key: 'WON', label: 'Closed Won', accentColor: 'border-emerald-600' },
  { key: 'LOST', label: 'Closed Lost', accentColor: 'border-red-500' },
];

export const PipelineKanban: React.FC<PipelineKanbanProps> = ({
  onSelectLead,
  onAddLead,
}) => {
  const { accessibleLeads, updateLeadStage } = useCRMData();
  const { isAdmin } = useAuth();

  const [draggedLeadId, setDraggedLeadId] = useState<string | null>(null);

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData('leadId', id);
    setDraggedLeadId(id);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, stage: PipelineStage) => {
    e.preventDefault();
    const leadId = e.dataTransfer.getData('leadId') || draggedLeadId;
    if (leadId) {
      updateLeadStage(leadId, stage);
    }
    setDraggedLeadId(null);
  };

  const getStageStats = (stage: PipelineStage) => {
    const stageLeads = accessibleLeads.filter((l) => l.stage === stage);
    const totalValue = stageLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
    return { count: stageLeads.length, totalValue, leads: stageLeads };
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="page-title">Sales Pipeline</h2>
          <p className="page-description">Drag cards between stages. Changes are saved instantly with audit trail.</p>
        </div>
        <button onClick={onAddLead} className="btn btn-dark btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4 text-brand" />
          Add Lead
        </button>
      </div>

      {/* Kanban Board */}
      <div className="flex gap-3 overflow-x-auto pb-6 pt-1">
        {STAGES.map((col) => {
          const { count, totalValue, leads: stageLeads } = getStageStats(col.key);

          return (
            <div
              key={col.key}
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, col.key)}
              className="w-64 shrink-0 flex flex-col bg-slate-100/50 rounded-xl border border-slate-200 max-h-[calc(100vh-200px)]"
            >
              {/* Column header */}
              <div className={`p-3 border-t-2 ${col.accentColor} bg-white rounded-t-xl border-b border-slate-200`}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800">{col.label}</span>
                  <span className="text-xs font-mono text-slate-500 bg-slate-100 rounded px-1.5 py-0.5">{count}</span>
                </div>
                <div className="mt-0.5 text-xs font-mono font-semibold text-slate-700">
                  {formatCurrency(totalValue)}
                </div>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto p-2 space-y-2">
                {stageLeads.length === 0 ? (
                  <div className="h-20 border border-dashed border-slate-200 rounded-lg flex items-center justify-center text-xs text-slate-500">
                    Drop here
                  </div>
                ) : (
                  stageLeads.map((lead) => (
                    <div
                      key={lead.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, lead.id)}
                      onClick={() => onSelectLead(lead.id)}
                      className="p-3 bg-white rounded-lg border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all cursor-grab active:cursor-grabbing space-y-2 group"
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs text-slate-500 truncate">{lead.source}</span>
                        <span className={`text-xs font-semibold shrink-0 ${
                          lead.priority === 'URGENT' ? 'text-red-600' :
                          lead.priority === 'HIGH' ? 'text-amber-600' : 'text-slate-500'
                        }`}>{lead.priority}</span>
                      </div>

                      <div>
                        <div className="text-xs font-semibold text-slate-900 group-hover:text-brand transition-colors line-clamp-1">
                          {lead.company}
                        </div>
                        <div className="text-xs text-slate-500 truncate">{lead.name}</div>
                      </div>

                      <div className="flex items-center justify-between pt-1.5 border-t border-slate-100">
                        <span className="text-xs font-mono font-semibold text-slate-900">
                          {formatCurrency(lead.dealValue, lead.currency)}
                        </span>
                        <span className="text-xs font-mono text-emerald-700">{lead.probability}%</span>
                      </div>

                      {isAdmin && (
                        <div className="text-xs text-slate-500 flex items-center gap-1">
                          <User className="w-2.5 h-2.5" />
                          <span className="truncate">{lead.ownerName}</span>
                        </div>
                      )}

                      {lead.nextFollowUpDate && (
                        <div className="text-xs text-slate-500 flex items-center gap-1 pt-0.5">
                          <Clock className="w-2.5 h-2.5 text-amber-500 shrink-0" />
                          <span className="truncate">{formatDate(lead.nextFollowUpDate)}</span>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
