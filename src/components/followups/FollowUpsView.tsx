import { localDateStr } from '../../utils/dates';
import React, { useState } from 'react';
import {
  Clock,
  CheckCircle2,
  Calendar,
  AlertCircle,
  Phone,
  MessageCircle,
  Mail,
  Plus,
  Users,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { FollowUp } from '../../types';
import { formatDate } from '../../utils/timezone';
import { EmptyState } from '../common/EmptyState';

interface FollowUpsViewProps {
  onScheduleFollowUp: () => void;
  onAddLead?: () => void;
  onSelectLead: (leadId: string) => void;
}

export const FollowUpsView: React.FC<FollowUpsViewProps> = ({
  onScheduleFollowUp,
  onAddLead,
  onSelectLead,
}) => {
  const { accessibleFollowUps, completeFollowUp, accessibleLeads } = useCRMData();

  const [activeTab, setActiveTab] = useState<'today' | 'upcoming' | 'overdue' | 'completed'>('today');
  const [completeNotesModal, setCompleteNotesModal] = useState<FollowUp | null>(null);
  const [outcomeNotes, setOutcomeNotes] = useState('');

  const todayStr = localDateStr();

  const todayList = accessibleFollowUps.filter((f) => f.dueDate === todayStr && f.status === 'PENDING');
  const upcomingList = accessibleFollowUps.filter((f) => f.dueDate > todayStr && f.status === 'PENDING');
  const overdueList = accessibleFollowUps.filter(
    (f) => (f.dueDate < todayStr || f.status === 'OVERDUE') && f.status !== 'COMPLETED'
  );
  const completedList = accessibleFollowUps.filter((f) => f.status === 'COMPLETED');

  const currentList =
    activeTab === 'today'
      ? todayList
      : activeTab === 'upcoming'
      ? upcomingList
      : activeTab === 'overdue'
      ? overdueList
      : completedList;

  const handleFinishCompletion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completeNotesModal) return;

    completeFollowUp(completeNotesModal.id, outcomeNotes);
    setCompleteNotesModal(null);
    setOutcomeNotes('');
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="page-title">Follow-Ups</h2>
          <p className="page-description">Track every touchpoint. Never lose a prospect.</p>
        </div>
        <button onClick={onScheduleFollowUp} className="btn btn-primary btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4 text-brand" />
          Add Follow-Up
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 bg-white rounded-t-xl overflow-x-auto">
        {([
          { id: 'today', label: `Today (${todayList.length})` },
          { id: 'upcoming', label: `Upcoming (${upcomingList.length})` },
          { id: 'overdue', label: `Overdue (${overdueList.length})`, danger: true },
          { id: 'completed', label: `Completed (${completedList.length})` },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? (tab as { danger?: boolean }).danger ? 'border-red-500 text-red-600' : 'border-brand text-brand'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Follow-up Cards */}
      <div className="space-y-2">
        {currentList.length === 0 ? (
          <div className="card">
            {accessibleLeads.length === 0 && onAddLead ? (
              <EmptyState
                icon={Users}
                tone="brand"
                title="Add a lead to start following up"
                description="Follow-ups are reminders attached to a lead, so start by adding one."
                action={{ label: 'Add a lead', onClick: onAddLead, icon: Plus }}
              />
            ) : (
              <EmptyState
                icon={activeTab === 'overdue' ? CheckCircle2 : Clock}
                tone="green"
                title={
                  activeTab === 'overdue' ? 'Nothing overdue' :
                  activeTab === 'today' ? "You're clear for today" :
                  activeTab === 'upcoming' ? 'No upcoming follow-ups' : 'No completed follow-ups yet'
                }
                description={
                  activeTab === 'overdue' ? 'Every follow-up is on schedule. Nice work.' :
                  activeTab === 'completed' ? 'Follow-ups you complete will be kept here.' :
                  'Schedule a reminder so no lead goes quiet.'
                }
                action={activeTab === 'overdue' || activeTab === 'completed' ? undefined : { label: 'Schedule follow-up', onClick: onScheduleFollowUp, icon: Plus }}
              />
            )}
          </div>
        ) : (
          currentList.map((fu) => (
            <div key={fu.id} className="card-hover p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="badge badge-dark">{fu.action}</span>
                  <span className={`badge ${
                    fu.priority === 'URGENT' ? 'badge-red' :
                    fu.priority === 'HIGH' ? 'badge-amber' : 'badge-slate'
                  }`}>{fu.priority}</span>
                  <span className="text-xs tabular-nums text-slate-500">
                    Due: {formatDate(fu.dueDate)} · {fu.dueTime}
                  </span>
                </div>

                <div onClick={() => onSelectLead(fu.leadId)}
                  className="text-sm font-semibold text-slate-900 hover:text-brand cursor-pointer transition-colors">
                  {fu.leadCompany}
                </div>
                <div className="text-xs text-slate-500">
                  Contact: <strong className="text-slate-700">{fu.leadName}</strong>
                </div>

                {fu.notes && (
                  <p className="text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100 max-w-2xl">{fu.notes}</p>
                )}
                {fu.completedNotes && (
                  <p className="text-xs text-emerald-800 bg-emerald-50 px-3 py-2 rounded-lg border border-emerald-100 max-w-2xl">
                    <strong>Outcome:</strong> {fu.completedNotes}
                  </p>
                )}
              </div>

              <div className="shrink-0 self-end sm:self-center">
                {fu.status !== 'COMPLETED' ? (
                  <button onClick={() => { setCompleteNotesModal(fu); setOutcomeNotes(''); }}
                    className="btn btn-secondary btn-sm">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Mark Done
                  </button>
                ) : (
                  <span className="badge badge-green">Done</span>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Complete Outcome Modal */}
      {completeNotesModal && (
        <div className="modal-backdrop">
          <div className="modal max-w-md">
            <div className="modal-header">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Record Follow-up Outcome</h3>
                <p className="text-xs text-slate-500">{completeNotesModal.action} · {completeNotesModal.leadCompany}</p>
              </div>
            </div>
            <form onSubmit={handleFinishCompletion}>
              <div className="modal-body">
                <label className="label">What was the result?</label>
                <textarea rows={3} required value={outcomeNotes}
                  onChange={(e) => setOutcomeNotes(e.target.value)}
                  placeholder="Client confirmed interest, requested revised pricing by Thursday..."
                  className="textarea" />
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setCompleteNotesModal(null)} className="btn btn-secondary btn-md">Cancel</button>
                <button type="submit" className="btn btn-primary btn-md">Save & Complete</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
