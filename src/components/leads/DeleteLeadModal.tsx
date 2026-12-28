import React, { useEffect, useRef } from 'react';
import { Trash2, X } from 'lucide-react';
import { Lead } from '../../types';

interface DeleteLeadModalProps {
  lead: Lead;
  isOpen: boolean;
  counts: {
    followUps: number;
    meetings: number;
    activities: number;
    pricing: number;
  };
  onClose: () => void;
  onConfirm: () => void;
}

export const DeleteLeadModal: React.FC<DeleteLeadModalProps> = ({
  lead,
  isOpen,
  counts,
  onClose,
  onConfirm,
}) => {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    cancelRef.current?.focus();
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const extras: string[] = [];
  if (counts.followUps > 0) extras.push(`${counts.followUps} follow-up${counts.followUps === 1 ? '' : 's'}`);
  if (counts.meetings > 0) extras.push(`${counts.meetings} meeting${counts.meetings === 1 ? '' : 's'}`);
  if (counts.activities > 0) extras.push(`${counts.activities} activit${counts.activities === 1 ? 'y' : 'ies'}`);
  if (counts.pricing > 0) extras.push(`${counts.pricing} pricing entr${counts.pricing === 1 ? 'y' : 'ies'}`);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal max-w-md"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="dl-title"
        aria-describedby="dl-desc"
      >
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-red-50 text-red-600 flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <Trash2 className="w-5 h-5" />
            </span>
            <h2 id="dl-title" className="text-base font-semibold text-ink truncate">
              Delete lead?
            </h2>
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

        <div className="modal-body space-y-2 text-sm text-slate-700" id="dl-desc">
          <p>
            Are you sure you want to permanently delete{' '}
            <strong className="font-semibold text-ink">{lead.company}</strong>
            {lead.name ? ` (${lead.name})` : ''}?
          </p>
          {extras.length > 0 && (
            <p className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-red-800">
              This will also remove {extras.join(', ')}.
            </p>
          )}
          <p className="text-slate-600">This action cannot be undone. An entry will be kept in the audit log.</p>
        </div>

        <div className="modal-footer">
          <button ref={cancelRef} type="button" onClick={onClose} className="btn btn-secondary btn-md">
            Cancel
          </button>
          <button type="button" onClick={onConfirm} className="btn btn-danger btn-md">
            <Trash2 className="w-4 h-4" aria-hidden="true" />
            Delete lead
          </button>
        </div>
      </div>
    </div>
  );
};
