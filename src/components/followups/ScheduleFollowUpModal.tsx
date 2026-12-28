import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClock,
  CalendarPlus,
  FileText,
  Mail,
  MessageCircle,
  MessagesSquare,
  MoreHorizontal,
  Phone,
  Search,
  Send,
  Tag,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead, FollowUpAction, LeadPriority } from '../../types';
import { localDateStr } from '../../utils/dates';

interface ScheduleFollowUpModalProps {
  /** Fixed lead (opened from a lead's own page). Omit to let the user pick one. */
  lead?: Lead;
  /** Leads to choose from when no fixed lead is given. */
  leads?: Lead[];
  isOpen: boolean;
  onClose: () => void;
  onFollowUpScheduled?: () => void;
}

const ACTIONS: { id: FollowUpAction; label: string; icon: LucideIcon }[] = [
  { id: 'Call', label: 'Call', icon: Phone },
  { id: 'WhatsApp', label: 'WhatsApp', icon: MessageCircle },
  { id: 'Email', label: 'Email', icon: Mail },
  { id: 'Send Proposal', label: 'Send proposal', icon: Send },
  { id: 'Send Catalogue', label: 'Send catalogue', icon: FileText },
  { id: 'Schedule Meeting', label: 'Book a meeting', icon: CalendarPlus },
  { id: 'Price Follow-up', label: 'Price follow-up', icon: Tag },
  { id: 'Internal Discussion', label: 'Internal chat', icon: MessagesSquare },
  { id: 'Other', label: 'Other', icon: MoreHorizontal },
];

const PRIORITIES: { id: LeadPriority; label: string; on: string }[] = [
  { id: 'LOW', label: 'Low', on: 'bg-slate-700 border-slate-700' },
  { id: 'MEDIUM', label: 'Medium', on: 'bg-brand border-brand' },
  { id: 'HIGH', label: 'High', on: 'bg-amber-600 border-amber-600' },
  { id: 'URGENT', label: 'Urgent', on: 'bg-red-600 border-red-600' },
];

const plus = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return localDateStr(d); };

export const ScheduleFollowUpModal: React.FC<ScheduleFollowUpModalProps> = ({ lead: fixedLead, leads = [], isOpen, onClose, onFollowUpScheduled }) => {
  const { addFollowUp } = useCRMData();

  const [leadId, setLeadId] = useState(fixedLead?.id || '');
  const [leadQuery, setLeadQuery] = useState('');
  const lead = fixedLead || leads.find((l) => l.id === leadId);

  const [action, setAction] = useState<FollowUpAction>('Call');
  const [dueDate, setDueDate] = useState(plus(1));
  const [dueTime, setDueTime] = useState('11:00');
  const [priority, setPriority] = useState<LeadPriority>('MEDIUM');
  const [notes, setNotes] = useState('');
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => { if (isOpen) firstField.current?.focus(); }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  const filtered = useMemo(() => {
    const q = leadQuery.trim().toLowerCase();
    const list = [...leads].sort((a, b) => a.company.localeCompare(b.company));
    return q ? list.filter((l) => `${l.company} ${l.name}`.toLowerCase().includes(q)) : list;
  }, [leads, leadQuery]);

  const today = localDateStr();
  const inPast = !!dueDate && !!dueTime && new Date(`${dueDate}T${dueTime}:00`).getTime() < Date.now() - 60000;
  const canSubmit = !!lead && !!dueDate && !!dueTime && !inPast;
  const presets = [
    { label: 'Today', date: today },
    { label: 'Tomorrow', date: plus(1) },
    { label: 'In 3 days', date: plus(3) },
    { label: 'Next week', date: plus(7) },
  ];

  if (!isOpen) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !lead) return;
    addFollowUp({
      leadId: lead.id,
      leadName: lead.name,
      leadCompany: lead.company,
      leadPhone: lead.phone,
      action,
      dueDate,
      dueTime,
      priority,
      notes: notes.trim(),
    });
    onClose();
    onFollowUpScheduled?.();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal max-w-lg" role="dialog" aria-modal="true" aria-labelledby="sf-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0" aria-hidden="true"><AlarmClock className="w-5 h-5" /></span>
            <div className="min-w-0">
              <h2 id="sf-title" className="text-base font-semibold text-ink">Add a follow-up</h2>
              <p className="text-sm text-slate-600 truncate">{lead ? `${lead.company} · ${lead.name}` : 'Pick a lead, then choose what to do and when'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" aria-hidden="true" /></button>
        </div>

        <form id="sf-form" onSubmit={submit} className="modal-body space-y-5">
          {!fixedLead && (
            <div>
              <label htmlFor="sf-lead-q" className="label">Lead</label>
              <div className="relative mb-2">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
                <input id="sf-lead-q" ref={firstField} type="search" value={leadQuery} onChange={(e) => setLeadQuery(e.target.value)} placeholder="Search by company or contact" className="input pl-9" />
              </div>
              <label htmlFor="sf-lead" className="sr-only">Choose a lead</label>
              <select id="sf-lead" required value={leadId} onChange={(e) => setLeadId(e.target.value)} className="select">
                <option value="">{filtered.length ? 'Choose a lead…' : 'No leads match'}</option>
                {filtered.map((l) => <option key={l.id} value={l.id}>{l.company} — {l.name}</option>)}
              </select>
            </div>
          )}

          <fieldset>
            <legend className="label">What will you do?</legend>
            <div className="grid grid-cols-3 gap-2" role="radiogroup">
              {ACTIONS.map((a) => (
                <button key={a.id} type="button" role="radio" aria-checked={action === a.id} onClick={() => setAction(a.id)}
                  className={`flex items-center justify-center gap-1.5 px-2 py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${action === a.id ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                  <a.icon className="w-4 h-4 shrink-0" aria-hidden="true" /><span className="truncate">{a.label}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <div className="label">When</div>
            <div className="flex flex-wrap gap-2 mb-2.5">
              {presets.map((p) => (
                <button key={p.label} type="button" onClick={() => setDueDate(p.date)} aria-pressed={dueDate === p.date}
                  className={`px-3 py-1.5 text-sm font-medium rounded-full border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${dueDate === p.date ? 'bg-brand-light text-brand border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                  {p.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sf-date" className="sr-only">Due date</label>
                <input id="sf-date" type="date" required min={today} value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="input tabular-nums" />
              </div>
              <div>
                <label htmlFor="sf-time" className="sr-only">Due time</label>
                <input id="sf-time" type="time" required value={dueTime} onChange={(e) => setDueTime(e.target.value)} className="input tabular-nums" />
              </div>
            </div>
            {inPast && <p role="alert" className="text-sm text-red-600 mt-2">That time has already passed. Pick a later time.</p>}
          </div>

          <fieldset>
            <legend className="label">Priority</legend>
            <div className="grid grid-cols-4 gap-2" role="radiogroup">
              {PRIORITIES.map((p) => (
                <button key={p.id} type="button" role="radio" aria-checked={priority === p.id} onClick={() => setPriority(p.id)}
                  className={`py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${priority === p.id ? `${p.on} text-white` : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                  {p.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="sf-notes" className="label">Reminder note <span className="text-slate-500 font-normal">(optional)</span></label>
            <textarea id="sf-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Ask if the board has signed off, confirm they got the revised quote…" className="textarea" />
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-md">Cancel</button>
          <button type="submit" form="sf-form" disabled={!canSubmit} className="btn btn-primary btn-md disabled:opacity-50 disabled:cursor-not-allowed">Add follow-up</button>
        </div>
      </div>
    </div>
  );
};
