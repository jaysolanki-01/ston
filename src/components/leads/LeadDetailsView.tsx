import { formatTime12, localDateStr } from '../../utils/dates';
import { STAGES, priorityBadge, stageMeta } from '../../utils/stages';
import React, { useState } from 'react';
import {
  Building,
  User as UserIcon,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  ArrowLeft,
  Share2,
  CheckCircle2,
  Zap,
  AlertTriangle,
  XCircle,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Lead, LostReason, PipelineStage } from '../../types';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate, formatRelativeTime } from '../../utils/timezone';
import { DualTimeDisplay } from '../common/DualTimeDisplay';
import { LeadQuickActionBar } from '../common/LeadQuickActionBar';
import { ScheduleMeetingModal } from '../meetings/ScheduleMeetingModal';
import { ScheduleFollowUpModal } from '../followups/ScheduleFollowUpModal';
import { UpdatePricingModal } from './UpdatePricingModal';
import { AddActivityModal } from './AddActivityModal';
import { CustomerLocationMap } from './CustomerLocationMap';
import { EditLocationModal } from './EditLocationModal';
import { EditLeadModal } from './EditLeadModal';
import { DeleteLeadModal } from './DeleteLeadModal';
import { createGoogleCalendarUrl, downloadIcsFile } from '../../utils/googleCalendar';

interface LeadDetailsViewProps {
  leadId: string;
  onBack: () => void;
}

export const LeadDetailsView: React.FC<LeadDetailsViewProps> = ({ leadId, onBack }) => {
  const {
    leads,
    updateLead,
    deleteLead,
    updateLeadStage,
    reassignLead,
    getLeadActivities,
    pricingHistory,
    followUps,
    meetings,
  } = useCRMData();
  const { currentUser, isAdmin, users } = useAuth();

  const lead = leads.find((l) => l.id === leadId);

  // Tab navigation
  const [activeTab, setActiveTab] = useState<'overview' | 'timeline' | 'pricing' | 'meetings' | 'followups'>('overview');

  // Modals
  const [showMeetingModal, setShowMeetingModal] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);
  const [showReassignModal, setShowReassignModal] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [showEditLocationModal, setShowEditLocationModal] = useState(false);
  const [showEditLeadModal, setShowEditLeadModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);

  // Lost form
  const [lostReason, setLostReason] = useState<LostReason>('Price Too High');
  const [lostNotes, setLostNotes] = useState('');

  // Reassign form
  const [selectedNewOwner, setSelectedNewOwner] = useState(users[0]?.id || '');

  if (!lead) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-slate-200">
        <AlertCircle className="w-10 h-10 text-amber-500 mx-auto mb-2" />
        <h3 className="text-base font-bold text-slate-800">Lead Record Not Found</h3>
        <p className="text-xs text-slate-500 mb-4">The lead may have been deleted or you do not have permission.</p>
        <button
          onClick={onBack}
          className="px-4 py-2 text-xs font-semibold bg-brand text-white rounded-lg"
        >
          Return to Leads
        </button>
      </div>
    );
  }

  // Strict check if not admin and not owner
  if (!isAdmin && lead.ownerId !== currentUser?.id) {
    return (
      <div className="p-8 text-center bg-white rounded-2xl border border-red-200">
        <ShieldAlert className="w-12 h-12 text-red-500 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-900">Access Restricted by Security Policy</h3>
        <p className="text-xs text-slate-500 max-w-md mx-auto mb-4">
          This record belongs to <strong>{lead.ownerName}</strong>. As per Sarvopaya CRM data governance rules, sales executives are only permitted access to their own assigned clients.
        </p>
        <button
          onClick={onBack}
          className="px-4 py-2 text-xs font-bold bg-brand text-white rounded-lg"
        >
          Return to My Workspace
        </button>
      </div>
    );
  }

  const activities = getLeadActivities(lead.id);
  const leadPricing = pricingHistory.filter((p) => p.leadId === lead.id);
  const leadFollowUps = followUps.filter((f) => f.leadId === lead.id);
  const leadMeetings = meetings.filter((m) => m.leadId === lead.id);

  const handleStageChange = (newStage: PipelineStage) => {
    if (newStage === 'LOST') {
      setShowLostModal(true);
      return;
    }
    updateLeadStage(lead.id, newStage);
  };

  const handleConfirmLost = (e: React.FormEvent) => {
    e.preventDefault();
    updateLead(lead.id, {
      status: 'Lost',
      probability: 0,
      lostReason,
      lostNotes,
    });
    updateLeadStage(lead.id, 'LOST');
    setShowLostModal(false);
  };

  const handleConfirmReassign = () => {
    if (selectedNewOwner) {
      reassignLead(lead.id, selectedNewOwner);
      setShowReassignModal(false);
    }
  };

  const todayStr = localDateStr();
  const openStages = STAGES.filter((st) => st.key !== 'WON' && st.key !== 'LOST');
  const stageIdx = openStages.findIndex((st) => st.key === lead.stage);
  const isClosed = lead.stage === 'WON' || lead.stage === 'LOST';
  const stage = stageMeta(lead.stage);
  const due = lead.nextFollowUpDate;
  const overdue = !!due && due < todayStr && !isClosed;
  const dueToday = due === todayStr;
  const contactLine = lead.contactPerson && lead.contactPerson !== lead.name ? `${lead.name} (${lead.contactPerson})` : lead.name;
  const place = [lead.city, lead.country].filter(Boolean).join(', ');

  const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
    <div className="min-w-0">
      <dt className="text-xs font-medium text-slate-600">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-ink break-words">{children || <span className="font-normal text-slate-500">—</span>}</dd>
    </div>
  );

  return (
    <div className="space-y-4 animate-in fade-in duration-150">
      {/* Breadcrumb + page actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm min-w-0">
          <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 font-medium text-slate-600 hover:text-ink cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            All leads
          </button>
          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span className="font-semibold text-ink truncate" aria-current="page">{lead.company}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => setShowEditLeadModal(true)} className="btn btn-secondary btn-sm">
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            Edit
          </button>
          {isAdmin && (
            <button type="button" onClick={() => setShowReassignModal(true)} className="btn btn-secondary btn-sm">
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
              Reassign owner
            </button>
          )}
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="btn btn-ghost btn-sm text-red-600 hover:bg-red-50 hover:text-red-700"
            aria-label="Delete lead"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete
          </button>
          <DualTimeDisplay clientTimezone={lead.timezone} clientCity={lead.city} />
        </div>
      </div>

      {/* Header card */}
      <div className="card p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 mb-2">
              <span className={`badge ${stage.tint} border-transparent`}>
                <span className={`w-1.5 h-1.5 rounded-full ${stage.dot}`} aria-hidden="true" /> {stage.label}
              </span>
              <span className={`badge ${priorityBadge(lead.priority)}`}>{lead.priority.charAt(0) + lead.priority.slice(1).toLowerCase()} priority</span>
              {lead.source && <span className="badge badge-slate">{lead.source}</span>}
            </div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">{lead.company}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1.5 font-medium text-ink"><UserIcon className="w-4 h-4 text-slate-500" aria-hidden="true" />{contactLine}</span>
              {place && <span className="inline-flex items-center gap-1.5"><MapPin className="w-4 h-4 text-slate-500" aria-hidden="true" />{place}</span>}
              {lead.industry && <span className="inline-flex items-center gap-1.5"><Building className="w-4 h-4 text-slate-500" aria-hidden="true" />{lead.industry}</span>}
              {lead.ownerName && <span>Owner <strong className="font-semibold text-ink">{lead.ownerName}</strong></span>}
            </div>
          </div>

          <div className="md:text-right shrink-0">
            <div className="text-xs font-medium text-slate-600">Deal value</div>
            <div className="text-3xl font-bold text-ink tabular-nums tracking-tight">{formatCurrency(lead.dealValue, lead.currency)}</div>
            <div className="text-xs text-slate-600 tabular-nums">
              {lead.probability}% likely · weighted <span className="font-semibold text-emerald-700">{formatCurrency(lead.expectedRevenue ?? 0, lead.currency)}</span>
            </div>
          </div>
        </div>

        {/* Stage progress */}
        <div>
          <div className="flex items-center justify-between gap-3 mb-2">
            <h2 className="text-sm font-semibold text-ink">Stage</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleStageChange('WON')}
                aria-pressed={lead.stage === 'WON'}
                className={`btn btn-sm ${lead.stage === 'WON' ? 'bg-emerald-600 text-white hover:bg-emerald-700' : 'btn-secondary'}`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> {lead.stage === 'WON' ? 'Won' : 'Mark won'}
              </button>
              <button
                type="button"
                onClick={() => handleStageChange('LOST')}
                aria-pressed={lead.stage === 'LOST'}
                className={`btn btn-sm ${lead.stage === 'LOST' ? 'bg-red-600 text-white hover:bg-red-700' : 'btn-secondary'}`}
              >
                <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> {lead.stage === 'LOST' ? 'Lost' : 'Mark lost'}
              </button>
            </div>
          </div>
          <ol className="relative flex gap-1.5 overflow-x-auto pb-1" aria-label="Pipeline stages">
            {openStages.map((st, i) => {
              const current = st.key === lead.stage;
              const passed = !isClosed ? i < stageIdx : lead.stage === 'WON';
              return (
                <li key={st.key} className="flex-1 min-w-[4.75rem]">
                  <button
                    type="button"
                    onClick={() => handleStageChange(st.key)}
                    aria-current={current ? 'step' : undefined}
                    className="group w-full text-left cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                  >
                    <span className={`block h-1.5 rounded-full transition-colors ${current ? 'bg-brand' : passed ? 'bg-brand/40' : 'bg-slate-200 group-hover:bg-slate-300'}`} />
                    <span className={`mt-1.5 block text-xs ${current ? 'font-semibold text-brand' : 'font-medium text-slate-600 group-hover:text-ink'}`}>
                      {st.label}
                      {current && <span className="sr-only"> (current stage)</span>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Next action: one place, colour only when it needs attention */}
        <div
          className={`rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            overdue ? 'bg-red-50 border-red-200' : due ? 'bg-brand-light/50 border-brand/20' : 'bg-slate-50 border-dashed border-slate-300'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${overdue ? 'bg-red-100 text-red-600' : due ? 'bg-brand-light text-brand' : 'bg-slate-100 text-slate-500'}`} aria-hidden="true">
              {overdue ? <AlertTriangle className="w-4 h-4" /> : <Zap className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <div className="text-xs font-medium text-slate-600">
                Next action{overdue && <span className="ml-1.5 font-semibold text-red-700">· Overdue</span>}{dueToday && <span className="ml-1.5 font-semibold text-brand">· Today</span>}
              </div>
              {due ? (
                <div className="text-sm font-semibold text-ink sm:truncate">
                  {lead.nextAction || 'Follow-up call'} <span className="font-normal text-slate-600 tabular-nums">· {formatDate(due)}, {formatTime12(lead.nextFollowUpTime || '11:00')}</span>
                </div>
              ) : (
                <div className="text-sm text-slate-600">Nothing scheduled. Set the next step so this deal doesn’t go quiet.</div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setShowFollowUpModal(true)} className="btn btn-secondary btn-sm">
              <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {due ? 'Reschedule' : 'Schedule follow-up'}
            </button>
            <button type="button" onClick={() => setShowMeetingModal(true)} className="btn btn-primary btn-sm">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" /> Book meeting
            </button>
          </div>
        </div>

        <LeadQuickActionBar
          lead={lead}
          onScheduleMeeting={() => setShowMeetingModal(true)}
          onAddFollowUp={() => setShowFollowUpModal(true)}
          onUpdatePricing={() => setShowPricingModal(true)}
          onAddActivity={() => setShowActivityModal(true)}
        />
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Lead sections" className="relative flex gap-1 overflow-x-auto border-b border-line">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'timeline', label: 'Activity', n: activities.length },
          { key: 'pricing', label: 'Pricing', n: leadPricing.length },
          { key: 'meetings', label: 'Meetings', n: leadMeetings.length },
          { key: 'followups', label: 'Follow-ups', n: leadFollowUps.length },
        ].map((tab) => (
          <button
            key={tab.key}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key as typeof activeTab)}
            className={`-mb-px py-2.5 px-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 rounded-t focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              activeTab === tab.key ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'
            }`}
          >
            {tab.label}
            {typeof tab.n === 'number' && (
              <span className={`text-xs font-semibold tabular-nums rounded-full px-1.5 min-w-5 text-center ${activeTab === tab.key ? 'bg-brand-light text-brand' : 'bg-slate-100 text-slate-600'}`}>{tab.n}</span>
            )}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            {lead.stage === 'LOST' && (
              <div role="status" className="p-4 bg-red-50 border border-red-200 rounded-xl">
                <div className="text-sm font-semibold text-red-800">Lost: {lead.lostReason}</div>
                <p className="text-sm text-red-700 mt-0.5">{lead.lostNotes || 'No notes provided.'}</p>
              </div>
            )}

            <section className="card p-5" aria-labelledby="req-h">
              <h2 id="req-h" className="section-title mb-3">Requirement</h2>
              <p className={`text-sm leading-relaxed ${lead.requirement ? 'text-ink' : 'text-slate-500'}`}>
                {lead.requirement || 'No detailed requirement logged yet.'}
              </p>
              <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-4 mt-4 pt-4 border-t border-line">
                <Field label="Solution pitched">{lead.productServiceRequired}</Field>
                <Field label="Estimated budget"><span className="tabular-nums">{formatCurrency(lead.estimatedBudget, lead.currency)}</span></Field>
                <Field label="Decision maker">{lead.decisionMaker}</Field>
              </dl>
            </section>

            <section className="card p-5" aria-labelledby="com-h">
              <div className="flex items-center justify-between gap-3 mb-3">
                <h2 id="com-h" className="section-title">Commercials</h2>
                <button type="button" onClick={() => setShowPricingModal(true)} className="text-xs font-semibold text-brand hover:underline cursor-pointer">Update pricing</button>
              </div>
              <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-4">
                <Field label="Initial pitch"><span className="tabular-nums">{formatCurrency(lead.initialPricePitched, lead.currency)}</span></Field>
                <Field label="Latest pitch"><span className="tabular-nums">{formatCurrency(lead.latestPricePitched, lead.currency)}</span></Field>
                <Field label="Discount">
                  <span className={`tabular-nums ${lead.discountOffered ? 'text-red-600' : ''}`}>
                    {lead.discountOffered ? formatCurrency(lead.discountOffered, lead.currency) : '0'} ({lead.discountPercentage || 0}%)
                  </span>
                </Field>
                <Field label="Net value"><span className="tabular-nums text-emerald-700">{formatCurrency(lead.dealValue, lead.currency)}</span></Field>
              </dl>
              {lead.paymentTerms && (
                <p className="mt-4 pt-4 border-t border-line text-sm text-slate-600"><span className="font-semibold text-ink">Payment terms:</span> {lead.paymentTerms}</p>
              )}
            </section>
          </div>

          {/* Right column: contact first (what you use most), then location */}
          <div className="space-y-4">
            <section className="card p-5" aria-labelledby="contact-h">
              <h2 id="contact-h" className="section-title mb-3">Contact</h2>
              <ul className="space-y-3 text-sm">
                <li className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0" aria-hidden="true"><Phone className="w-4 h-4" /></span>
                  <div className="min-w-0">
                    <div className="text-xs text-slate-600">Phone</div>
                    {lead.phone ? <a href={`tel:${lead.phone}`} className="font-semibold text-ink hover:text-brand tabular-nums">{lead.phone}</a> : <span className="text-slate-500">—</span>}
                  </div>
                </li>
                <li className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0" aria-hidden="true"><Mail className="w-4 h-4" /></span>
                  <div className="min-w-0">
                    <div className="text-xs text-slate-600">Email</div>
                    {lead.email ? <a href={`mailto:${lead.email}`} className="font-semibold text-ink hover:text-brand break-all">{lead.email}</a> : <span className="text-slate-500">—</span>}
                  </div>
                </li>
                {lead.website && (
                  <li className="flex items-center gap-3">
                    <span className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0" aria-hidden="true"><ExternalLink className="w-4 h-4" /></span>
                    <div className="min-w-0">
                      <div className="text-xs text-slate-600">Website</div>
                      <a href={lead.website} target="_blank" rel="noopener noreferrer" className="font-semibold text-ink hover:text-brand break-all">{lead.website.replace(/^https?:\/\//, '')}<span className="sr-only"> (opens in a new tab)</span></a>
                    </div>
                  </li>
                )}
              </ul>
            </section>

            <CustomerLocationMap
              companyName={lead.company}
              fullAddress={lead.fullAddress || ''}
              city={lead.city}
              state={lead.state || ''}
              country={lead.country}
              postalCode={lead.postalCode}
              latitude={lead.latitude}
              longitude={lead.longitude}
              height="240px"
              onEditLocation={() => setShowEditLocationModal(true)}
              onCoordinatesResolved={(coords) => {
                if (!lead.latitude || !lead.longitude) {
                  updateLead(lead.id, {
                    latitude: coords.lat,
                    longitude: coords.lng,
                    mapsLocationUrl: `https://maps.google.com/?q=${coords.lat},${coords.lng}`,
                  });
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Activity Timeline Tab */}
      {activeTab === 'timeline' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Chronological Activity Stream</h3>
              <p className="text-xs text-slate-500">Every call, WhatsApp message, pricing change, and meeting</p>
            </div>
            <button
              onClick={() => setShowActivityModal(true)}
              className="px-3 py-1.5 text-xs font-bold text-white bg-brand hover:bg-brand-dark rounded-lg cursor-pointer"
            >
              + Log Activity
            </button>
          </div>

          <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
            {activities.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No activities logged yet.</p>
            ) : (
              activities.map((act) => (
                <div key={act.id} className="relative group">
                  <div className="absolute -left-6 top-1 w-3 h-3 rounded-full border-2 border-white bg-brand shadow-xs" />
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/70 hover:border-slate-300 transition-colors">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-bold text-slate-900 flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded text-xs tabular-nums bg-white border border-slate-200 text-slate-700">
                          {act.type}
                        </span>
                        {act.title}
                      </span>
                      <span className="text-xs text-slate-500">
                        {formatRelativeTime(act.createdAt)} ({formatDate(act.createdAt)})
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 leading-relaxed">{act.description}</p>
                    <div className="text-xs text-slate-500 mt-2 font-medium">Logged by: {act.userName}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Pricing Log Tab */}
      {activeTab === 'pricing' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Immutable Pricing Audit History</h3>
              <p className="text-xs text-slate-500">Every price revision, discount granted, and note</p>
            </div>
            <button
              onClick={() => setShowPricingModal(true)}
              className="px-3 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg cursor-pointer"
            >
              + Record New Pitch
            </button>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Price Pitched</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Net Deal Value</th>
                  <th className="px-4 py-3">Context / Justification</th>
                  <th className="px-4 py-3">Added By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {leadPricing.map((pr) => (
                  <tr key={pr.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-500">{formatDate(pr.createdAt)}</td>
                    <td className="px-4 py-3 tabular-nums font-bold text-slate-800">
                      {formatCurrency(pr.amount, pr.currency)}
                    </td>
                    <td className="px-4 py-3 text-red-600 tabular-nums">
                      {pr.discountAmount ? formatCurrency(pr.discountAmount, pr.currency) : '—'}
                    </td>
                    <td className="px-4 py-3 tabular-nums font-black text-emerald-700">
                      {formatCurrency(Math.max(0, pr.amount - (pr.discountAmount || 0)), pr.currency)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{pr.notes || '—'}</td>
                    <td className="px-4 py-3 text-slate-700 font-medium">{pr.createdByName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Meetings Tab */}
      {activeTab === 'meetings' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Scheduled & Completed Meetings</h3>
              <p className="text-xs text-slate-500">Integrated with Google Calendar & Google Meet</p>
            </div>
            <button
              onClick={() => setShowMeetingModal(true)}
              className="px-3 py-1.5 text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 rounded-lg cursor-pointer"
            >
              + Schedule Meeting
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {leadMeetings.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 col-span-2">No meetings scheduled for this lead.</p>
            ) : (
              leadMeetings.map((m) => (
                <div key={m.id} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                  <div className="flex items-center justify-between font-bold">
                    <span className="text-slate-900">{m.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-xs ${
                        m.status === 'Completed'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-violet-100 text-violet-800'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div className="text-slate-500 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>
                      {formatDate(m.date)} at {m.time} ({m.clientTimezone})
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {m.googleMeetUrl && (
                      <a
                        href={m.googleMeetUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-emerald-700 font-bold hover:underline"
                      >
                        <span>Join Google Meet Call →</span>
                      </a>
                    )}

                    <a
                      href={createGoogleCalendarUrl({
                        title: m.title,
                        startDate: m.date,
                        startTime: m.time,
                        durationMinutes: m.durationMinutes || 45,
                        location: m.googleMeetUrl || m.location || 'Google Meet',
                        description: `Client: ${m.leadCompany}\nHost: ${m.userName || 'Sales Rep'}\nGoogle Meet Room: ${m.googleMeetUrl || 'N/A'}`,
                        attendees: m.attendees || (m.leadEmail ? [m.leadEmail] : []),
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 bg-violet-50 hover:bg-violet-100 text-violet-800 rounded-md text-xs font-semibold transition-colors border border-violet-200"
                      title="Sync directly to Google Calendar"
                    >
                      <Calendar className="w-3 h-3 text-violet-600" />
                      <span>Google Calendar</span>
                      <ExternalLink className="w-2.5 h-2.5 text-violet-500" />
                    </a>

                    <button
                      type="button"
                      onClick={() =>
                        downloadIcsFile({
                          title: m.title,
                          startDate: m.date,
                          startTime: m.time,
                          durationMinutes: m.durationMinutes || 45,
                          location: m.googleMeetUrl || m.location || 'Google Meet',
                          description: `Client: ${m.leadCompany}\nHost: ${m.userName || 'Sales Rep'}\nGoogle Meet Room: ${m.googleMeetUrl || 'N/A'}`,
                          attendees: m.attendees || (m.leadEmail ? [m.leadEmail] : []),
                        }, `meeting-${m.leadCompany.toLowerCase().replace(/[^a-z0-9]/g, '-')}`)
                      }
                      className="inline-flex items-center gap-1 px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-md text-xs font-medium transition-colors"
                      title="Download .ics invite file"
                    >
                      <span>.ICS</span>
                    </button>
                  </div>
                  {m.summary && (
                    <div className="p-2 bg-white rounded border border-slate-200 mt-2">
                      <span className="font-bold text-slate-700 block">Debrief Summary:</span>
                      <p className="text-slate-600">{m.summary}</p>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Follow-ups Tab */}
      {activeTab === 'followups' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Follow-up Tasks & Reminders</h3>
              <p className="text-xs text-slate-500">Track calls, quotes, and check-ins</p>
            </div>
            <button
              onClick={() => setShowFollowUpModal(true)}
              className="px-3 py-1.5 text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg cursor-pointer"
            >
              + Schedule Follow-up
            </button>
          </div>

          <div className="space-y-2">
            {leadFollowUps.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">No follow-ups recorded.</p>
            ) : (
              leadFollowUps.map((fu) => (
                <div
                  key={fu.id}
                  className="flex items-center justify-between p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{fu.action}</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                          fu.status === 'COMPLETED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : fu.status === 'OVERDUE'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {fu.status}
                      </span>
                    </div>
                    <p className="text-slate-600">{fu.notes || 'No description'}</p>
                    <div className="text-xs text-slate-500">
                      Due: {formatDate(fu.dueDate)} at {fu.dueTime}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Modal Components */}
      <ScheduleMeetingModal
        lead={lead}
        isOpen={showMeetingModal}
        onClose={() => setShowMeetingModal(false)}
      />

      <ScheduleFollowUpModal
        lead={lead}
        isOpen={showFollowUpModal}
        onClose={() => setShowFollowUpModal(false)}
      />

      <UpdatePricingModal
        lead={lead}
        isOpen={showPricingModal}
        onClose={() => setShowPricingModal(false)}
      />

      <AddActivityModal
        lead={lead}
        isOpen={showActivityModal}
        onClose={() => setShowActivityModal(false)}
      />

      {/* Lost Reason Modal */}
      {showLostModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-red-600">Mark Lead as Lost</h3>
            <p className="text-xs text-slate-600">
              Please specify why this deal was lost so we can diagnose competitive risks in our sales reporting.
            </p>
            <form onSubmit={handleConfirmLost} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Reason for Loss</label>
                <select
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value as LostReason)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="Price Too High">Price Too High</option>
                  <option value="Competitor Selected">Competitor Selected</option>
                  <option value="No Requirement">No Requirement</option>
                  <option value="Budget Issue">Budget Issue</option>
                  <option value="Timing Issue">Timing Issue</option>
                  <option value="No Response">No Response / Ghosted</option>
                  <option value="Internal Decision">Internal Decision to Postpone</option>
                  <option value="Project Cancelled">Project Cancelled</option>
                  <option value="Location Issue">Location / Geographic Barrier</option>
                  <option value="Other">Other Reason</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Lost Notes</label>
                <textarea
                  rows={3}
                  required
                  value={lostNotes}
                  onChange={(e) => setLostNotes(e.target.value)}
                  placeholder="Competitor price, client objection remarks..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowLostModal(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-brand rounded-lg"
                >
                  Confirm Lost
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Reassign Owner Modal */}
      {showReassignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">Reassign Lead Ownership</h3>
            <p className="text-xs text-slate-500">
              Transfer &quot;{lead.company}&quot; to another sales executive or assign to yourself.
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Owner</label>
              <select
                value={selectedNewOwner}
                onChange={(e) => setSelectedNewOwner(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowReassignModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReassign}
                className="px-4 py-2 text-xs font-bold text-white bg-brand rounded-lg"
              >
                Transfer Lead
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Location & Pinpoint Coordinates Modal */}
      {showEditLocationModal && (
        <EditLocationModal
          isOpen={showEditLocationModal}
          onClose={() => setShowEditLocationModal(false)}
          leadId={lead.id}
          companyName={lead.company}
          currentAddress={{
            fullAddress: lead.fullAddress || '',
            city: lead.city,
            state: lead.state || '',
            country: lead.country,
            postalCode: lead.postalCode || '',
            latitude: lead.latitude,
            longitude: lead.longitude,
          }}
          onSaveLocation={(updatedLocation) => {
            updateLead(lead.id, updatedLocation);
          }}
        />
      )}
      {/* Edit Lead Details Modal */}
      <EditLeadModal
        lead={lead}
        isOpen={showEditLeadModal}
        onClose={() => setShowEditLeadModal(false)}
      />

      {/* Delete Lead Confirmation Modal */}
      <DeleteLeadModal
        lead={lead}
        isOpen={showDeleteModal}
        counts={{
          followUps: leadFollowUps.length,
          meetings: leadMeetings.length,
          activities: activities.length,
          pricing: leadPricing.length,
        }}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={() => {
          deleteLead(lead.id);
          setShowDeleteModal(false);
          onBack();
        }}
      />
    </div>
  );
};
