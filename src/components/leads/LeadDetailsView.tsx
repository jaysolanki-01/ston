import { formatTime12 } from '../../utils/dates';
import React, { useState } from 'react';
import {
  Building,
  User as UserIcon,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Clock,
  TrendingUp,
  FileText,
  DollarSign,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  ShieldAlert,
  ArrowLeft,
  Share2,
  CheckCircle2,
  Zap,
  AlertTriangle,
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
import { createGoogleCalendarUrl, downloadIcsFile } from '../../utils/googleCalendar';

interface LeadDetailsViewProps {
  leadId: string;
  onBack: () => void;
}

export const LeadDetailsView: React.FC<LeadDetailsViewProps> = ({ leadId, onBack }) => {
  const {
    leads,
    updateLead,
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

  return (
    <div className="space-y-5 animate-in fade-in duration-150">
      {/* Top Breadcrumb & Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to All Leads</span>
        </button>

        <div className="flex items-center gap-2">
          {isAdmin && (
            <button
              onClick={() => setShowReassignModal(true)}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:border-slate-400 rounded-lg transition-colors cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
              <span>Reassign Owner</span>
            </button>
          )}

          <DualTimeDisplay clientTimezone={lead.timezone} clientCity={lead.city} />
        </div>
      </div>

      {/* Main Lead Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className="px-2 py-0.5 rounded text-xs font-bold tracking-wide uppercase bg-slate-100 text-slate-700">
                {lead.source}
              </span>

              <span
                className={`px-2 py-0.5 rounded text-xs font-bold tracking-wide uppercase ${
                  lead.priority === 'URGENT'
                    ? 'bg-red-100 text-red-800'
                    : lead.priority === 'HIGH'
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {lead.priority} Priority
              </span>

              <span className="px-2 py-0.5 rounded text-xs font-bold tracking-wide uppercase bg-blue-50 text-blue-700">
                {lead.status}
              </span>

              {lead.ownerName && (
                <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-50 border border-slate-200 text-slate-600">
                  Owner: <strong>{lead.ownerName}</strong>
                </span>
              )}
            </div>

            <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>{lead.company}</span>
            </h1>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 mt-1">
              <span className="flex items-center gap-1 font-semibold text-slate-800">
                <UserIcon className="w-3.5 h-3.5 text-slate-500" />
                {lead.name} {lead.contactPerson !== lead.name && `(${lead.contactPerson})`}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                {lead.city}, {lead.country}
              </span>
              <span className="text-slate-500">•</span>
              <span>{lead.industry}</span>
            </div>
          </div>

          {/* Deal Value Box */}
          <div className="flex md:flex-col items-baseline md:items-end justify-between p-3.5 bg-slate-50 border border-slate-200 rounded-xl shrink-0">
            <span className="text-xs font-bold text-slate-500">Pipeline Deal Value</span>
            <div className="tabular-nums font-black text-2xl text-slate-900">
              {formatCurrency(lead.dealValue, lead.currency)}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
              <span>Weighted ({lead.probability}%):</span>
              <span className="tabular-nums font-bold text-emerald-700">
                {formatCurrency(lead.expectedRevenue ?? 0, lead.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* IMMEDIATE NEXT ACTION HERO BANNER (P0 Visibility improvement) */}
        <div className="p-3.5 bg-linear-to-r from-amber-50 to-orange-50 border border-amber-200/90 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center font-bold shrink-0 shadow-xs">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-200/60 px-1.5 py-0.2 rounded">
                  Scheduled Next Action
                </span>
                {lead.nextFollowUpDate && (
                  <span className="text-xs tabular-nums font-bold text-amber-950 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-amber-700" />
                    <span>Due: {formatDate(lead.nextFollowUpDate)}, {formatTime12(lead.nextFollowUpTime || '11:00')}</span>
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-slate-900 mt-0.5">
                {lead.nextAction || 'Follow-up Call & Pitch Progression'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setShowFollowUpModal(true)}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 border border-amber-300 text-amber-900 text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>Reschedule</span>
            </button>

            <button
              onClick={() => setShowMeetingModal(true)}
              className="px-3 py-1.5 bg-brand hover:bg-brand-dark text-white text-xs font-bold rounded-lg transition-colors cursor-pointer flex items-center gap-1 shadow-2xs"
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span>Book Meeting</span>
            </button>
          </div>
        </div>

        {/* Pipeline Stage Bar */}
        <div className="pt-2 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-500 mb-2">Stage Progression:</div>
          <div className="flex sm:grid sm:grid-cols-8 gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {[
              { key: 'NEW', label: 'New' },
              { key: 'CONTACTED', label: 'Contacted' },
              { key: 'QUALIFIED', label: 'Qualified' },
              { key: 'MEETING_SCHEDULED', label: 'Meeting' },
              { key: 'PROPOSAL_SENT', label: 'Proposal' },
              { key: 'NEGOTIATION', label: 'Negotiation' },
              { key: 'WON', label: 'Won' },
              { key: 'LOST', label: 'Lost' },
            ].map((stg) => {
              const isActive = lead.stage === stg.key;
              const isWon = stg.key === 'WON';
              const isLost = stg.key === 'LOST';

              return (
                <button
                  key={stg.key}
                  type="button"
                  onClick={() => handleStageChange(stg.key as PipelineStage)}
                  className={`py-2 px-3 sm:px-1 shrink-0 text-center rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    isActive
                      ? isWon
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : isLost
                        ? 'bg-brand text-white shadow-xs'
                        : 'bg-brand text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {stg.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Quick Action Bar for instant Call, WhatsApp, Meeting, Pricing */}
        <div className="pt-2">
          <LeadQuickActionBar
            lead={lead}
            onScheduleMeeting={() => setShowMeetingModal(true)}
            onAddFollowUp={() => setShowFollowUpModal(true)}
            onUpdatePricing={() => setShowPricingModal(true)}
            onAddActivity={() => setShowActivityModal(true)}
          />
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Lead sections" className="flex overflow-x-auto border-b border-slate-200 bg-white px-2 sm:px-4 rounded-xl shadow-xs">
        {[
          { key: 'overview', label: 'Lead Overview' },
          { key: 'timeline', label: `Activity History (${activities.length})` },
          { key: 'pricing', label: `Pricing Log (${leadPricing.length})` },
          { key: 'meetings', label: `Meetings (${leadMeetings.length})` },
          { key: 'followups', label: `Follow-ups (${leadFollowUps.length})` },
        ].map((tab) => (
          <button
            key={tab.key}
            role="tab"
            aria-selected={activeTab === tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`py-3.5 px-4 text-xs font-bold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === tab.key
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left Column: Requirements & Commercials */}
          <div className="lg:col-span-2 space-y-5">
            {/* Requirement Summary */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-xs font-bold text-slate-500 mb-3">
                Client Requirement & Scope
              </h3>
              <p className="text-sm text-slate-800 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                {lead.requirement || 'No detailed requirement logged yet.'}
              </p>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-500 block text-xs font-bold">Solution Pitched</span>
                  <span className="font-semibold text-slate-900">{lead.productServiceRequired}</span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-500 block text-xs font-bold">Estimated Budget</span>
                  <span className="tabular-nums font-bold text-slate-900">
                    {formatCurrency(lead.estimatedBudget, lead.currency)}
                  </span>
                </div>
                <div className="p-3 bg-slate-50 rounded-lg border border-slate-100">
                  <span className="text-slate-500 block text-xs font-bold">Decision Maker</span>
                  <span className="font-semibold text-slate-900">{lead.decisionMaker}</span>
                </div>
              </div>
            </div>

            {/* Commercial Breakdown */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
              <h3 className="text-xs font-bold text-slate-500 mb-3">
                Commercials & Proposal Status
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 bg-slate-50 rounded-lg">
                  <span className="text-slate-500 text-xs font-bold">Initial Pitch</span>
                  <div className="tabular-nums font-bold text-slate-700">
                    {formatCurrency(lead.initialPricePitched, lead.currency)}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg">
                  <span className="text-slate-500 text-xs font-bold">Latest Pitch</span>
                  <div className="tabular-nums font-bold text-slate-900">
                    {formatCurrency(lead.latestPricePitched, lead.currency)}
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-lg">
                  <span className="text-slate-500 text-xs font-bold">Concession / Discount</span>
                  <div className="tabular-nums font-bold text-red-600">
                    {lead.discountOffered ? formatCurrency(lead.discountOffered, lead.currency) : '0'} ({lead.discountPercentage}%)
                  </div>
                </div>

                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                  <span className="text-emerald-800 text-xs font-bold">Current Net Value</span>
                  <div className="tabular-nums font-black text-emerald-800 text-sm">
                    {formatCurrency(lead.dealValue, lead.currency)}
                  </div>
                </div>
              </div>

              {lead.paymentTerms && (
                <div className="mt-3 text-xs text-slate-600">
                  <strong className="text-slate-800">Payment Terms:</strong> {lead.paymentTerms}
                </div>
              )}
            </div>

            {/* If Lost */}
            {lead.stage === 'LOST' && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-xl space-y-1">
                <div className="text-xs font-bold text-red-800">
                  Deal Lost Diagnostic: {lead.lostReason}
                </div>
                <p className="text-xs text-red-700">{lead.lostNotes || 'No notes provided.'}</p>
              </div>
            )}
          </div>

          {/* Right Column: Contact & Location */}
          <div className="space-y-5">
            {/* Real Interactive Google Map & Segregated Pincode, City, State, Country */}
            <CustomerLocationMap
              companyName={lead.company}
              fullAddress={lead.fullAddress || ''}
              city={lead.city}
              state={lead.state || ''}
              country={lead.country}
              postalCode={lead.postalCode}
              latitude={lead.latitude}
              longitude={lead.longitude}
              height="280px"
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

            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
              <h3 className="text-xs font-bold text-slate-500">
                Contact & Communication Channels
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-slate-500 block text-xs font-bold">Direct Phone</span>
                  <a href={`tel:${lead.phone}`} className="font-semibold text-blue-600 hover:underline">
                    {lead.phone}
                  </a>
                </div>

                <div>
                  <span className="text-slate-500 block text-xs font-bold">Email Address</span>
                  <a href={`mailto:${lead.email}`} className="font-semibold text-blue-600 hover:underline">
                    {lead.email}
                  </a>
                </div>

                {lead.website && (
                  <div>
                    <span className="text-slate-500 block text-xs font-bold">Website</span>
                    <a
                      href={lead.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-slate-700 hover:text-slate-900 inline-flex items-center gap-1"
                    >
                      {lead.website} <ExternalLink className="w-3 h-3 text-slate-500" />
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Next Scheduled Action Box */}
            <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5 shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-amber-600" />
                  Next Sales Follow-up
                </span>
                <button
                  onClick={() => setShowFollowUpModal(true)}
                  className="text-xs font-bold text-amber-800 hover:underline cursor-pointer"
                >
                  Change
                </button>
              </div>

              {lead.nextFollowUpDate ? (
                <div className="text-xs text-amber-950">
                  <div className="font-bold text-sm">{lead.nextAction}</div>
                  <div>
                    Due: <strong>{formatDate(lead.nextFollowUpDate)}</strong> at {formatTime12(lead.nextFollowUpTime || '11:00')}
                  </div>
                </div>
              ) : (
                <div className="text-xs text-amber-800 italic">No next action set. Schedule one now.</div>
              )}
            </div>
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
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
    </div>
  );
};
