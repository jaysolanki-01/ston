import { localDateStr } from '../../utils/dates';
import React, { useState } from 'react';
import {
  Clock,
  Calendar,
  X,
  CheckCircle2,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead, FollowUpAction, LeadPriority } from '../../types';

interface ScheduleFollowUpModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  onFollowUpScheduled?: () => void;
}

export const ScheduleFollowUpModal: React.FC<ScheduleFollowUpModalProps> = ({
  lead,
  isOpen,
  onClose,
  onFollowUpScheduled,
}) => {
  const { addFollowUp } = useCRMData();

  const [action, setAction] = useState<FollowUpAction>('Call');
  const [dueDate, setDueDate] = useState(
    localDateStr(new Date(Date.now() + 86400000))
  );
  const [dueTime, setDueTime] = useState('11:00');
  const [priority, setPriority] = useState<LeadPriority>('HIGH');
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    addFollowUp({
      leadId: lead.id,
      leadName: lead.name,
      leadCompany: lead.company,
      action,
      dueDate,
      dueTime,
      priority,
      notes,
    });

    onClose();
    if (onFollowUpScheduled) onFollowUpScheduled();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Set Next Action / Follow-up</h2>
              <p className="text-xs text-slate-500">{lead.company} • {lead.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Next Action Type
            </label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as FollowUpAction)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="Call">Call</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Email">Email</option>
              <option value="Send Proposal">Send Proposal</option>
              <option value="Send Catalogue">Send Catalogue / Brochure</option>
              <option value="Schedule Meeting">Schedule Meeting</option>
              <option value="Price Follow-up">Price Negotiation Follow-up</option>
              <option value="Internal Discussion">Internal Discussion</option>
              <option value="Other">Other Action</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Date</label>
              <input
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-200 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Due Time</label>
              <input
                type="time"
                required
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-amber-200 outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as LeadPriority)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent (Must Call)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Reminder Instructions / Context</label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Inquire about board signoff, confirm whether revised quote received..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Schedule Follow-up
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
