import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Phone,
  MessageCircle,
  Mail,
  FileText,
  MapPin,
  ArrowUpRight,
  Clock,
  User as UserIcon,
  Target,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Lead, PipelineStage } from '../../types';
import { useCRMData } from '../../contexts/CRMDataContext';
import { formatCurrency, formatDate, formatRelativeTime } from '../../utils/timezone';
import { STAGES, priorityBadge, stageMeta } from '../../utils/stages';
import { DualTimeDisplay } from '../common/DualTimeDisplay';
import { QuickLogModal } from '../common/QuickLogModal';
import { EditLeadModal } from './EditLeadModal';
import { DeleteLeadModal } from './DeleteLeadModal';

interface LeadDrawerProps {
  lead: Lead | null;
  onClose: () => void;
  onOpenFull: (leadId: string) => void;
}

type Channel = 'CALL' | 'WHATSAPP' | 'EMAIL' | 'NOTE';

const digits = (s: string) => (s || '').replace(/[^\d]/g, '');

/**
 * Right-hand slide-over with the essentials of a lead, so reps can triage without
 * leaving the list or board. The full workspace stays one click away.
 */
export const LeadDrawer: React.FC<LeadDrawerProps> = ({ lead, onClose, onOpenFull }) => {
  const { activities, followUps, meetings, pricingHistory, updateLeadStage, deleteLead } = useCRMData();
  const [logChannel, setLogChannel] = useState<Channel | null>(null);
  const [showEdit, setShowEdit] = useState(false);
  const [showDelete, setShowDelete] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const childOpenRef = useRef(false);
  childOpenRef.current = !!logChannel || showEdit || showDelete;

  // Focus management: move focus in on open, restore it on close; Escape closes.
  useEffect(() => {
    if (!lead) return;
    returnFocusRef.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !childOpenRef.current) onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      returnFocusRef.current?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lead?.id]);

  if (!lead) return null;

  const recent = activities
    .filter((a) => a.leadId === lead.id)
    .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
    .slice(0, 5);

  const meta = stageMeta(lead.stage);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-ink/30 backdrop-blur-[1px]" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-drawer-title"
        className="fixed right-0 top-0 bottom-0 z-50 w-full sm:w-[440px] bg-white shadow-2xl border-l border-line flex flex-col"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line">
          <div className="min-w-0">
            <h2 id="lead-drawer-title" className="text-lg font-bold text-ink truncate">{lead.company}</h2>
            <p className="text-sm text-slate-600 flex items-center gap-1.5 truncate">
              <UserIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {lead.name}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0 -mr-2">
            <button
              type="button"
              onClick={() => setShowEdit(true)}
              aria-label="Edit lead"
              title="Edit lead"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <Pencil className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowDelete(true)}
              aria-label="Delete lead"
              title="Delete lead"
              className="p-2 rounded-lg text-slate-500 hover:bg-red-50 hover:text-red-600 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              ref={closeRef}
              onClick={onClose}
              aria-label="Close lead panel"
              className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Stage + badges */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`badge ${priorityBadge(lead.priority)}`}>{lead.priority}</span>
              <span className="badge badge-slate">{lead.status}</span>
            </div>
            <div>
              <label htmlFor="drawer-stage" className="label-sm">Pipeline stage</label>
              <div className="relative">
                <span className={`absolute left-3 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full ${meta.dot}`} aria-hidden="true" />
                <select
                  id="drawer-stage"
                  value={lead.stage}
                  onChange={(e) => updateLeadStage(lead.id, e.target.value as PipelineStage)}
                  className="select pl-8"
                >
                  {STAGES.map((s) => (
                    <option key={s.key} value={s.key}>{s.label}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Key figures */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-line p-3">
              <div className="text-xs text-slate-600">Deal value</div>
              <div className="text-sm font-bold text-ink mt-0.5">{formatCurrency(lead.dealValue, lead.currency)}</div>
            </div>
            <div className="rounded-xl border border-line p-3">
              <div className="text-xs text-slate-600">Probability</div>
              <div className="text-sm font-bold text-brand mt-0.5">{lead.probability}%</div>
            </div>
            <div className="rounded-xl border border-line p-3">
              <div className="text-xs text-slate-600">Expected</div>
              <div className="text-sm font-bold text-ink mt-0.5">
                {formatCurrency(lead.expectedRevenue ?? Math.round((lead.dealValue || 0) * (lead.probability || 0) / 100), lead.currency)}
              </div>
            </div>
          </div>

          {/* Contact */}
          <section aria-labelledby="drawer-contact">
            <h3 id="drawer-contact" className="text-xs font-semibold text-slate-600 mb-2">Contact</h3>
            <div className="space-y-1.5 text-sm">
              {lead.phone && (
                <a href={`tel:${lead.phone}`} className="flex items-center gap-2 text-ink hover:text-brand">
                  <Phone className="w-4 h-4 text-slate-500" aria-hidden="true" /> {lead.phone}
                </a>
              )}
              {lead.email && (
                <a href={`mailto:${lead.email}`} className="flex items-center gap-2 text-ink hover:text-brand break-all">
                  <Mail className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" /> {lead.email}
                </a>
              )}
              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                {[lead.city, lead.state, lead.country].filter(Boolean).join(', ')}
              </div>
              {lead.timezone && (
                <div className="pt-1">
                  <DualTimeDisplay clientTimezone={lead.timezone} clientCity={lead.city} compact />
                </div>
              )}
            </div>
          </section>

          {/* Requirement & next action */}
          {(lead.requirement || lead.nextAction || lead.nextFollowUpDate) && (
            <section aria-labelledby="drawer-next" className="space-y-3">
              {lead.requirement && (
                <div>
                  <h3 className="text-xs font-semibold text-slate-600 mb-1">Requirement</h3>
                  <p className="text-sm text-slate-700 leading-relaxed">{lead.requirement}</p>
                </div>
              )}
              {(lead.nextAction || lead.nextFollowUpDate) && (
                <div className="rounded-xl bg-brand-light/60 border border-brand/20 p-3">
                  <h3 id="drawer-next" className="text-xs font-semibold text-brand flex items-center gap-1.5 mb-1">
                    <Target className="w-3.5 h-3.5" aria-hidden="true" /> Next step
                  </h3>
                  {lead.nextAction && <p className="text-sm text-ink">{lead.nextAction}</p>}
                  {lead.nextFollowUpDate && (
                    <p className="text-xs text-slate-700 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {formatDate(lead.nextFollowUpDate)}{lead.nextFollowUpTime ? ` · ${lead.nextFollowUpTime}` : ''}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Recent activity */}
          <section aria-labelledby="drawer-activity">
            <h3 id="drawer-activity" className="text-xs font-semibold text-slate-600 mb-2">Recent activity</h3>
            {recent.length === 0 ? (
              <p className="text-sm text-slate-600">No activity logged yet.</p>
            ) : (
              <ul className="space-y-3 border-l border-line pl-4">
                {recent.map((a) => (
                  <li key={a.id} className="relative">
                    <span className="absolute -left-[21px] top-1.5 w-2 h-2 rounded-full bg-brand ring-4 ring-white" aria-hidden="true" />
                    <div className="text-sm font-medium text-ink">{a.title || a.type.replace(/_/g, ' ')}</div>
                    {a.description && <p className="text-xs text-slate-600 line-clamp-2">{a.description}</p>}
                    <div className="text-xs text-slate-500 mt-0.5">{a.userName} · {formatRelativeTime(a.createdAt)}</div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Footer actions */}
        <div className="border-t border-line px-5 py-3 space-y-3 bg-slate-50">
          <div className="grid grid-cols-4 gap-2">
            {([
              ['CALL', Phone, 'Call'],
              ['WHATSAPP', MessageCircle, 'WhatsApp'],
              ['EMAIL', Mail, 'Email'],
              ['NOTE', FileText, 'Note'],
            ] as [Channel, React.ElementType, string][]).map(([ch, Icon, label]) => (
              <button
                key={ch}
                type="button"
                onClick={() => {
                  if (ch === 'CALL' && lead.phone) window.open(`tel:${lead.phone}`, '_self');
                  if (ch === 'WHATSAPP' && lead.phone) window.open(`https://wa.me/${digits(lead.phone)}`, '_blank', 'noopener');
                  if (ch === 'EMAIL' && lead.email) window.open(`mailto:${lead.email}`, '_self');
                  setLogChannel(ch);
                }}
                className="flex flex-col items-center gap-1 rounded-lg border border-line bg-white py-2 text-xs font-medium text-slate-700 hover:border-brand hover:text-brand cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => onOpenFull(lead.id)} className="btn btn-primary btn-md w-full">
            Open full details <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {logChannel && (
        <QuickLogModal lead={lead} isOpen defaultChannel={logChannel} onClose={() => setLogChannel(null)} />
      )}
      <EditLeadModal lead={lead} isOpen={showEdit} onClose={() => setShowEdit(false)} />
      <DeleteLeadModal
        lead={lead}
        isOpen={showDelete}
        counts={{
          followUps: followUps.filter((f) => f.leadId === lead.id).length,
          meetings: meetings.filter((m) => m.leadId === lead.id).length,
          activities: activities.filter((a) => a.leadId === lead.id).length,
          pricing: pricingHistory.filter((p) => p.leadId === lead.id).length,
        }}
        onClose={() => setShowDelete(false)}
        onConfirm={() => {
          deleteLead(lead.id);
          setShowDelete(false);
          onClose();
        }}
      />
    </>
  );
};
