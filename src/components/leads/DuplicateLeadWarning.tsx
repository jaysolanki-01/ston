import React from 'react';
import { AlertTriangle, ExternalLink } from 'lucide-react';
import { DuplicateLeadMatch, DuplicateMatchField } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { toHash } from '../../router';
import { stageMeta } from '../../utils/stages';

interface DuplicateLeadWarningProps {
  match: DuplicateLeadMatch;
  onOpenExisting: () => void;
  note?: string;
}

const FIELD_LABEL: Record<DuplicateMatchField, string> = {
  phone: 'phone',
  whatsapp: 'WhatsApp',
  email: 'email',
  company: 'company',
};

function formatMatchList(fields: DuplicateMatchField[]): string {
  const labels = fields.map((f) => FIELD_LABEL[f]);
  if (labels.length <= 1) return labels[0] || 'details';
  if (labels.length === 2) return `${labels[0]} & ${labels[1]}`;
  return `${labels.slice(0, -1).join(', ')} & ${labels[labels.length - 1]}`;
}

export const DuplicateLeadWarning: React.FC<DuplicateLeadWarningProps> = ({
  match,
  onOpenExisting,
  note = 'You can still save if this is a separate deal.',
}) => {
  const { currentUser, isAdmin } = useAuth();
  const { lead, matchedBy } = match;
  const sm = stageMeta(lead.stage);
  const canOpen = isAdmin || lead.ownerId === currentUser?.id;

  return (
    <div
      role="status"
      aria-live="polite"
      className="px-6 py-3 bg-amber-50 border-b border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm text-amber-900 shrink-0"
    >
      <div className="flex items-start gap-2.5 min-w-0">
        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">
              Matching {formatMatchList(matchedBy)} found:
            </span>
            <span className="font-semibold text-ink truncate">{lead.company}</span>
            {lead.name && <span className="text-amber-800 truncate">({lead.name})</span>}
            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${sm.tint}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} aria-hidden="true" />
              {sm.label}
            </span>
          </div>
          <p className="text-xs text-amber-800 mt-0.5">
            Owned by <strong className="font-semibold">{lead.ownerName}</strong>. {note}
          </p>
        </div>
      </div>

      {canOpen && (
        <a
          href={toHash('leads', lead.id)}
          onClick={() => onOpenExisting()}
          className="btn btn-secondary btn-sm bg-white border-amber-300 text-amber-900 hover:bg-amber-100 hover:border-amber-400 shrink-0 self-start sm:self-center"
        >
          Open lead
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </a>
      )}
    </div>
  );
};
