import React, { useEffect, useRef, useState } from 'react';
import {
  Calendar,
  FileText,
  Mail,
  MessageCircle,
  MessageSquare,
  Phone,
  Send,
  X,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { ActivityType, Lead } from '../../types';

interface AddActivityModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  onActivityAdded?: () => void;
}

const ACTIVITY_OPTIONS: {
  id: ActivityType;
  label: string;
  defaultTitle: string;
  icon: React.ElementType;
}[] = [
  { id: 'CALL', label: 'Call', defaultTitle: 'Phone conversation', icon: Phone },
  { id: 'WHATSAPP', label: 'WhatsApp', defaultTitle: 'WhatsApp message', icon: MessageCircle },
  { id: 'EMAIL', label: 'Email', defaultTitle: 'Email communication', icon: Mail },
  { id: 'MEETING', label: 'Meeting', defaultTitle: 'Meeting notes', icon: Calendar },
  { id: 'PROPOSAL', label: 'Proposal', defaultTitle: 'Proposal sent', icon: Send },
  { id: 'NOTE', label: 'Note', defaultTitle: 'Internal note', icon: FileText },
];

export const AddActivityModal: React.FC<AddActivityModalProps> = ({
  lead,
  isOpen,
  onClose,
  onActivityAdded,
}) => {
  const { addActivity } = useCRMData();
  const [type, setType] = useState<ActivityType>('CALL');
  const [title, setTitle] = useState(ACTIVITY_OPTIONS[0].defaultTitle);
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const summaryRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setType('CALL');
    setTitle(ACTIVITY_OPTIONS[0].defaultTitle);
    setDescription('');
    setSubmitted(false);
    const t = setTimeout(() => summaryRef.current?.focus(), 20);
    return () => clearTimeout(t);
  }, [isOpen, lead.id]);

  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const summaryError = submitted && !description.trim() ? 'Add a short summary of what happened.' : '';

  const handleTypeChange = (next: ActivityType) => {
    const prevDefault = ACTIVITY_OPTIONS.find((o) => o.id === type)?.defaultTitle;
    const nextDefault = ACTIVITY_OPTIONS.find((o) => o.id === next)?.defaultTitle || 'Activity logged';
    setType(next);
    // Keep custom subjects the user typed; only swap when it's still an auto-filled default.
    if (!title.trim() || title === prevDefault) {
      setTitle(nextDefault);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!description.trim()) {
      summaryRef.current?.focus();
      return;
    }

    addActivity({
      leadId: lead.id,
      type,
      title: title.trim() || ACTIVITY_OPTIONS.find((o) => o.id === type)?.defaultTitle || 'Activity logged',
      description: description.trim(),
    });

    onClose();
    onActivityAdded?.();
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal max-w-lg" role="dialog" aria-modal="true" aria-labelledby="aa-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <MessageSquare className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="aa-title" className="text-base font-semibold text-ink">
                Log activity
              </h2>
              <p className="text-sm text-slate-600 truncate">
                {lead.company}
                {lead.name ? ` · ${lead.name}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form id="aa-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
          <fieldset>
            <legend className="label">Type</legend>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2" role="radiogroup">
              {ACTIVITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = type === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => handleTypeChange(opt.id)}
                    className={`flex flex-col items-center justify-center gap-1 rounded-lg border py-2.5 px-1 text-xs font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                      active
                        ? 'bg-brand border-brand text-white'
                        : 'bg-white border-line text-slate-700 hover:border-slate-400'
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <label htmlFor="aa-subject" className="label">
              Subject
            </label>
            <input
              id="aa-subject"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Short headline for the timeline"
              className="input"
            />
          </div>

          <div>
            <label htmlFor="aa-summary" className="label">
              Summary <span className="text-red-600" aria-hidden="true">*</span>
            </label>
            <textarea
              id="aa-summary"
              ref={summaryRef}
              rows={4}
              required
              aria-required="true"
              aria-invalid={!!summaryError}
              aria-describedby={summaryError ? 'aa-summary-e' : undefined}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What did the client say? Any objections, budget clues, or next steps…"
              className="textarea"
            />
            {summaryError && (
              <p id="aa-summary-e" className="text-sm text-red-600 mt-1">
                {summaryError}
              </p>
            )}
          </div>
        </form>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
            Cancel
          </button>
          <button type="submit" form="aa-form" className="btn btn-primary btn-md">
            Save activity
          </button>
        </div>
      </div>
    </div>
  );
};
