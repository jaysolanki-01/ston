import React, { useState } from 'react';
import {
  Phone,
  MessageCircle,
  Mail,
  CheckCircle2,
  X,
  FileText,
  Clock,
  Calendar,
  AlertCircle,
  Zap,
} from 'lucide-react';
import { Lead, PipelineStage } from '../../types';
import { useCRMData } from '../../contexts/CRMDataContext';
import { formatCurrency } from '../../utils/timezone';

interface QuickLogModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  defaultChannel?: 'CALL' | 'WHATSAPP' | 'EMAIL' | 'NOTE';
  onOpenScheduleMeeting?: () => void;
  onOpenScheduleFollowUp?: () => void;
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  lead,
  isOpen,
  onClose,
  defaultChannel = 'CALL',
  onOpenScheduleMeeting,
  onOpenScheduleFollowUp,
}) => {
  const { addActivity, updateLeadStage, updateLead } = useCRMData();

  const [interactionType, setInteractionType] = useState<'CALL' | 'WHATSAPP' | 'EMAIL' | 'NOTE'>(defaultChannel);
  const [outcome, setOutcome] = useState<'CONNECTED' | 'LEFT_VOICEMAIL' | 'BUSY' | 'INVALID' | 'RESCHEDULED'>('CONNECTED');
  const [notes, setNotes] = useState('');
  const [advanceStage, setAdvanceStage] = useState<PipelineStage | ''>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  // 1-Click Fast Outcome Presets (P1 productivity booster for SDRs/sales reps)
  const applyPreset = (presetOutcome: 'CONNECTED' | 'LEFT_VOICEMAIL' | 'BUSY' | 'RESCHEDULED', presetText: string, targetStage?: PipelineStage | '') => {
    setOutcome(presetOutcome);
    setNotes(presetText);
    if (targetStage) {
      setAdvanceStage(targetStage);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notes.trim()) return;

    setIsSubmitting(true);

    const titlePrefix = {
      CALL: 'Phone Call Logged',
      WHATSAPP: 'WhatsApp Message Sent',
      EMAIL: 'Email Sent',
      NOTE: 'Quick Note Added',
    }[interactionType];

    const description = `[${outcome.replace(/_/g, ' ')}] ${notes.trim()}`;

    // Add activity log
    addActivity({
      leadId: lead.id,
      type: interactionType,
      title: titlePrefix,
      description,
    });

    // If stage update selected, advance lead
    if (advanceStage && advanceStage !== lead.stage) {
      updateLeadStage(lead.id, advanceStage);
    } else {
      // Touch updatedAt
      updateLead(lead.id, { updatedAt: new Date().toISOString() });
    }

    setIsSubmitting(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white rounded-2xl max-w-lg w-full p-5 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-brand bg-red-50 px-2 py-0.5 rounded">
                1-Click Sales Action
              </span>
              <span className="text-xs tabular-nums text-slate-500 font-bold">{formatCurrency(lead.dealValue, lead.currency)}</span>
            </div>
            <h3 className="text-base font-bold text-slate-900 mt-1">
              Log Interaction with {lead.company}
            </h3>
            <p className="text-xs text-slate-500">Contact: {lead.name} · {lead.phone}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Interaction Channel Selector */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Communication Channel</label>
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setInteractionType('CALL')}
                className={`py-2 px-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all ${
                  interactionType === 'CALL'
                    ? 'border-blue-600 bg-blue-50 text-blue-800 shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Phone className="w-4 h-4 text-blue-600" />
                <span>Call</span>
              </button>

              <button
                type="button"
                onClick={() => setInteractionType('WHATSAPP')}
                className={`py-2 px-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all ${
                  interactionType === 'WHATSAPP'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <MessageCircle className="w-4 h-4 text-emerald-600" />
                <span>WhatsApp</span>
              </button>

              <button
                type="button"
                onClick={() => setInteractionType('EMAIL')}
                className={`py-2 px-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all ${
                  interactionType === 'EMAIL'
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-800 shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Mail className="w-4 h-4 text-indigo-600" />
                <span>Email</span>
              </button>

              <button
                type="button"
                onClick={() => setInteractionType('NOTE')}
                className={`py-2 px-2.5 rounded-xl border font-bold flex flex-col items-center gap-1 transition-all ${
                  interactionType === 'NOTE'
                    ? 'border-slate-800 bg-slate-100 text-slate-900 shadow-2xs'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <FileText className="w-4 h-4 text-slate-700" />
                <span>Quick Note</span>
              </button>
            </div>
          </div>

          {/* 1-Click Fast Outcome Presets (P1 feature) */}
          <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/90 space-y-1.5">
            <div className="flex items-center gap-1 text-xs font-bold text-slate-700">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>1-Click Fast Presets (Fills Note & Outcome Instantly):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => applyPreset('CONNECTED', 'Spoke with key contact. Interested in demo/proposal. Requested follow-up.', 'QUALIFIED')}
                className="px-2 py-1 bg-white hover:bg-blue-50 hover:text-blue-700 border border-slate-200 rounded-md text-xs font-medium text-slate-700 transition-colors"
              >
                ⚡ Spoke & Interested
              </button>
              <button
                type="button"
                onClick={() => applyPreset('BUSY', 'Client call was busy / unanswered. Will retry outreach.', '')}
                className="px-2 py-1 bg-white hover:bg-amber-50 hover:text-amber-700 border border-slate-200 rounded-md text-xs font-medium text-slate-700 transition-colors"
              >
                📞 Did Not Answer
              </button>
              <button
                type="button"
                onClick={() => applyPreset('LEFT_VOICEMAIL', 'Sent pitch deck & introductory summary via WhatsApp/Email.', '')}
                className="px-2 py-1 bg-white hover:bg-emerald-50 hover:text-emerald-700 border border-slate-200 rounded-md text-xs font-medium text-slate-700 transition-colors"
              >
                📄 Sent Pitch Info
              </button>
              <button
                type="button"
                onClick={() => applyPreset('RESCHEDULED', 'Client is currently in a meeting. Asked to call back later.', '')}
                className="px-2 py-1 bg-white hover:bg-purple-50 hover:text-purple-700 border border-slate-200 rounded-md text-xs font-medium text-slate-700 transition-colors"
              >
                ⏰ Call Back Later
              </button>
            </div>
          </div>

          {/* Outcome Status */}
          <div>
            <label className="block font-bold text-slate-700 mb-1.5">Outcome Status</label>
            <div className="flex flex-wrap gap-1.5">
              {[
                { key: 'CONNECTED', label: 'Spoke & Connected' },
                { key: 'LEFT_VOICEMAIL', label: 'Left Voicemail / Msg' },
                { key: 'BUSY', label: 'Call Busy / Did Not Answer' },
                { key: 'RESCHEDULED', label: 'Asked to Call Back Later' },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setOutcome(opt.key as any)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                    outcome === opt.key
                      ? 'bg-brand text-white border-brand'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Notes textarea */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Discussion Summary & Client Feedback <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Discussed proposal with Director. Highly receptive to custom CRM integration. Requested demonstration for Tuesday..."
              className="w-full p-2.5 border border-slate-300 rounded-xl text-xs outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand"
            />
          </div>

          {/* Advance stage dropdown (Optional) */}
          <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="font-bold text-slate-800 block">Move Lead Stage</span>
              <span className="text-xs text-slate-500">Current: {lead.stage.replace(/_/g, ' ')}</span>
            </div>
            <select
              value={advanceStage}
              onChange={(e) => setAdvanceStage(e.target.value as PipelineStage)}
              className="px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white font-semibold text-slate-800 text-xs outline-none"
            >
              <option value="">Keep current stage</option>
              <option value="CONTACTED">Advance to: Contacted</option>
              <option value="QUALIFIED">Advance to: Qualified</option>
              <option value="MEETING_SCHEDULED">Advance to: Meeting Scheduled</option>
              <option value="PROPOSAL_SENT">Advance to: Proposal Sent</option>
              <option value="NEGOTIATION">Advance to: Negotiation</option>
              <option value="WON">Mark: Closed Won 🏆</option>
              <option value="LOST">Mark: Lost</option>
            </select>
          </div>

          {/* Secondary Quick Triggers */}
          <div className="flex items-center gap-2 pt-1">
            {onOpenScheduleMeeting && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenScheduleMeeting();
                }}
                className="flex-1 py-2 px-3 border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-800 font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-violet-600" />
                <span>+ Schedule Meeting</span>
              </button>
            )}

            {onOpenScheduleFollowUp && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenScheduleFollowUp();
                }}
                className="flex-1 py-2 px-3 border border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>+ Schedule Follow-up</span>
              </button>
            )}
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-slate-600 hover:text-slate-800 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !notes.trim()}
              className="px-5 py-2 bg-brand hover:bg-brand-dark text-white font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>Save & Log to History</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
