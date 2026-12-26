import React, { useState } from 'react';
import {
  MessageSquare,
  X,
  CheckCircle2,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead, ActivityType } from '../../types';

interface AddActivityModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  onActivityAdded?: () => void;
}

export const AddActivityModal: React.FC<AddActivityModalProps> = ({
  lead,
  isOpen,
  onClose,
  onActivityAdded,
}) => {
  const { addActivity } = useCRMData();

  const [type, setType] = useState<ActivityType>('CALL');
  const [title, setTitle] = useState('Outbound Phone Call');
  const [description, setDescription] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) {
      alert('Please add a description of what transpired.');
      return;
    }

    addActivity({
      leadId: lead.id,
      type,
      title: title || `${type} Logged`,
      description,
    });

    onClose();
    if (onActivityAdded) onActivityAdded();
  };

  const handleTypeChange = (selected: ActivityType) => {
    setType(selected);
    const defaultTitles: Partial<Record<ActivityType, string>> = {
      CALL: 'Phone Conversation with Client',
      WHATSAPP: 'WhatsApp Message Exchange',
      EMAIL: 'Email Communication',
      MEETING: 'Meeting Sync',
      PROPOSAL: 'Proposal Dispatched',
      QUOTATION: 'Quotation Shared',
      FOLLOW_UP: 'Follow-up Check-in',
      NOTE: 'Internal Sales Note',
      PRICE_UPDATE: 'Price Revision Discussed',
      STATUS_CHANGE: 'Status Milestone Update',
      STAGE_CHANGE: 'Pipeline Movement',
      ASSIGNMENT: 'Reassignment Note',
    };
    setTitle(defaultTitles[selected] || 'Activity Logged');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-800 flex items-center justify-center font-bold">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Log Client Interaction</h2>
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
            <label className="block text-xs font-semibold text-slate-700 mb-1">Interaction Type</label>
            <select
              value={type}
              onChange={(e) => handleTypeChange(e.target.value as ActivityType)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
            >
              <option value="CALL">Call (Outbound / Inbound)</option>
              <option value="WHATSAPP">WhatsApp Conversation</option>
              <option value="EMAIL">Email Sent / Received</option>
              <option value="MEETING">Meeting Notes</option>
              <option value="NOTE">Internal Observation / Note</option>
              <option value="PROPOSAL">Proposal / Catalogue Sent</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Headline / Subject</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Conversation Summary / Outcomes</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What did the client say? Any objections, new decision makers, or specific requests?"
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
              className="px-4 py-2 text-xs font-bold text-white bg-brand hover:bg-brand-dark rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save to Timeline
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
