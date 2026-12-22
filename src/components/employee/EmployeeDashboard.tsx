import React, { Suspense, lazy, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowRight,
  Video,
  Mail,
  Phone,
  MessageCircle,
  MapPin,
  Flame,
  Sun,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/timezone';
import { daysAgo, greeting, localDateStr } from '../../utils/dates';
import { PipelineStage } from '../../types';
import { CommandCenterDateExportBar, DateFilterPreset } from '../dashboard/CommandCenterDateExportBar';
import { RecentActivityFeed } from '../dashboard/RecentActivityFeed';
import { MorningBriefModal } from '../common/MorningBriefModal';

const AllClientsMap = lazy(() =>
  import('../dashboard/AllClientsMap').then((m) => ({ default: m.AllClientsMap }))
);

interface EmployeeDashboardProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
  onScheduleFollowUp: () => void;
  onScheduleMeeting: () => void;
  onOpenPipeline: () => void;
}

const STAGES: { key: PipelineStage; label: string; bar: string }[] = [
  { key: 'NEW', label: 'New', bar: 'bg-slate-400' },
  { key: 'CONTACTED', label: 'Contacted', bar: 'bg-sky-400' },
  { key: 'QUALIFIED', label: 'Qualified', bar: 'bg-blue-500' },
  { key: 'MEETING_SCHEDULED', label: 'Meeting', bar: 'bg-indigo-500' },
  { key: 'PROPOSAL_SENT', label: 'Proposal', bar: 'bg-violet-500' },
  { key: 'NEGOTIATION', label: 'Negotiation', bar: 'bg-amber-500' },
  { key: 'WON', label: 'Won', bar: 'bg-emerald-500' },
];

type AgendaItem =
  | { kind: 'meeting'; id: string; time: string; leadId: string; title: string; company: string; link?: string; type: string }
  | { kind: 'followup'; id: string; time: string; leadId: string; title: string; company: string; phone: string; notes: string };

// Data written by older code paths uses action/time/googleMeetUrl; the types use actionType/startTime/meetLink.
const fuAction = (f: any): string => f.actionType ?? f.action ?? 'Follow-up';
const mtTime = (m: any): string => m.startTime ?? m.time ?? '';
const mtLink = (m: any): string | undefined => m.meetLink ?? m.googleMeetUrl;
const plural = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;

const digits = (s: string) => (s || '').replace(/[^\d+]/g, '');

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({
  onSelectLead,
  onAddLead,
  onScheduleFollowUp,
  onScheduleMeeting,
  onOpenPipeline,
}) => {
  const { currentUser } = useAuth();
  const { accessibleLeads, accessibleFollowUps, accessibleMeetings, activities, completeFollowUp } = useCRMData();

  const firstName = currentUser?.name ? currentUser.name.split(' ')[0] : 'there';
  const todayStr = localDateStr();

  const [dateFilterPreset, setDateFilterPreset] = useState<DateFilterPreset>('ALL_TIME');
  const [dateStart, setDateStart] = useState('');
  const [dateEnd, setDateEnd] = useState('');
  const [showMorningBriefModal, setShowMorningBriefModal] = useState(false);

  const handleDateRangeChange = (preset: DateFilterPreset, start: string, end: string) => {
    setDateFilterPreset(preset);
    setDateStart(start);
    setDateEnd(end);
  };

  const filteredLeads = accessibleLeads.filter((l) => {
    if (dateFilterPreset !== 'ALL_TIME' && dateStart && dateEnd) {
      const d = (l.createdAt || '').slice(0, 10);
      if (d < dateStart || d > dateEnd) return false;
    }
    return true;
  });

  const activeLeads = filteredLeads.filter((l) => l.stage !== 'WON' && l.stage !== 'LOST');
  const wonLeads = filteredLeads.filter((l) => l.stage === 'WON');
  const lostLeads = filteredLeads.filter((l) => l.stage === 'LOST');
  const pipelineValue = activeLeads.reduce((a, l) => a + (l.dealValue || 0), 0);
  const wonRevenue = wonLeads.reduce((a, l) => a + (l.dealValue || 0), 0);
  const decided = wonLeads.length + lostLeads.length;
  const winRate = decided ? Math.round((wonLeads.length / decided) * 100) : 0;

  // ---- Today's agenda: meetings + follow-ups merged and sorted by time ----
  const agenda = useMemo<AgendaItem[]>(() => {
    const meetings: AgendaItem[] = accessibleMeetings
      .filter((m) => m.date === todayStr && m.status === 'Scheduled')
      .map((m) => ({
        kind: 'meeting', id: m.id, time: mtTime(m), leadId: m.leadId, title: m.title,
        company: m.leadCompany, link: mtLink(m), type: m.meetingType,
      }));
    const followUps: AgendaItem[] = accessibleFollowUps
      .filter((f) => f.dueDate === todayStr && f.status === 'PENDING')
      .map((f) => ({
        kind: 'followup', id: f.id, time: f.dueTime, leadId: f.leadId, title: fuAction(f),
        company: f.leadCompany,
        phone: f.leadPhone || accessibleLeads.find((l) => l.id === f.leadId)?.phone || '',
        notes: f.notes,
      }));
    return [...meetings, ...followUps].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
  }, [accessibleMeetings, accessibleFollowUps, accessibleLeads, todayStr]);

  const overdue = accessibleFollowUps
    .filter((f) => f.dueDate < todayStr && f.status === 'PENDING')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  // Hot leads: high priority + still open, soonest next follow-up first
  const hotLeads = activeLeads
    .filter((l) => l.priority === 'HIGH' || l.priority === 'URGENT' || l.probability >= 70)
    .sort((a, b) => (a.nextFollowUpDate || '9999').localeCompare(b.nextFollowUpDate || '9999'))
    .slice(0, 5);

  const stageCounts = STAGES.map((s) => ({
    ...s,
    count: filteredLeads.filter((l) => l.stage === s.key).length,
    value: filteredLeads.filter((l) => l.stage === s.key).reduce((a, l) => a + (l.dealValue || 0), 0),
  }));
  const maxCount = Math.max(1, ...stageCounts.map((s) => s.count));

  const nowHHMM = new Date().toTimeString().slice(0, 5);
  const nextUpId = agenda.find((a) => (a.time || '') >= nowHHMM)?.id;

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-brand uppercase tracking-wider mb-1">My Day</p>
          <h1 className="page-title text-2xl">
            {greeting()}, {firstName}
          </h1>
          <p className="page-description">
            {agenda.length === 0 && overdue.length === 0
              ? 'Nothing scheduled — a good day for prospecting.'
              : `${agenda.length} on today's agenda${overdue.length ? ` · ${overdue.length} overdue` : ''}.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={onAddLead} className="btn btn-primary btn-md">
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add Lead
          </button>
          <button onClick={onScheduleFollowUp} className="btn btn-secondary btn-md">
            <Clock className="w-4 h-4" aria-hidden="true" />
            Follow-up
          </button>
          <button onClick={onScheduleMeeting} className="btn btn-secondary btn-md">
            <Calendar className="w-4 h-4" aria-hidden="true" />
            Meeting
          </button>
          <button onClick={() => setShowMorningBriefModal(true)} className="btn btn-secondary btn-md">
            <Mail className="w-4 h-4" aria-hidden="true" />
            Morning Brief
          </button>
        </div>
      </div>

      {/* ── KPI strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Pipeline</span>
          <div className="text-2xl font-bold text-ink">{formatCurrency(pipelineValue)}</div>
          <div className="text-xs text-slate-500">{plural(activeLeads.length, 'open opportunity', 'open opportunities')}</div>
        </div>
        <div className="stat-card">
          <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Won Revenue</span>
          <div className="text-2xl font-bold text-emerald-700">{formatCurrency(wonRevenue)}</div>
          <div className="text-xs text-slate-500">{plural(wonLeads.length, 'deal')} closed</div>
        </div>
        <div className="stat-card">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Win Rate</span>
          <div className="text-2xl font-bold text-brand">{decided ? `${winRate}%` : '—'}</div>
          <div className="text-xs text-slate-500">{decided ? `${wonLeads.length} won · ${lostLeads.length} lost` : 'No closed deals yet'}</div>
        </div>
        <div className={`stat-card ${overdue.length ? 'border-red-200 bg-red-50/40' : ''}`}>
          <span className={`text-xs font-semibold uppercase tracking-wide ${overdue.length ? 'text-red-700' : 'text-slate-500'}`}>Overdue</span>
          <div className={`text-2xl font-bold ${overdue.length ? 'text-red-700' : 'text-ink'}`}>{overdue.length}</div>
          <div className="text-xs text-slate-500">{overdue.length ? 'Needs action now' : 'You are on track'}</div>
        </div>
      </div>

      {/* ── Agenda + Attention ── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Today's agenda */}
        <section className="card p-5 lg:col-span-3" aria-labelledby="agenda-title">
          <div className="section-header">
            <div className="flex items-center gap-2">
              <Sun className="w-4 h-4 text-brand" aria-hidden="true" />
              <h2 id="agenda-title" className="section-title">Today's agenda</h2>
            </div>
            <span className="badge badge-blue">{plural(agenda.length, 'item')}</span>
          </div>

          {agenda.length === 0 ? (
            <div className="empty-state py-10">
              <div className="empty-state-icon"><CheckCircle2 className="w-5 h-5 text-emerald-600" /></div>
              <p className="empty-state-title">Your day is clear</p>
              <p className="empty-state-desc">No meetings or follow-ups due today. Add a lead or schedule a follow-up.</p>
            </div>
          ) : (
            <ol className="relative space-y-2 before:absolute before:left-[39px] before:top-2 before:bottom-2 before:w-px before:bg-line">
              {agenda.map((item) => {
                const isNext = item.id === nextUpId;
                return (
                  <li key={`${item.kind}-${item.id}`} className="flex items-stretch gap-3">
                    <div className="w-[34px] shrink-0 pt-3 text-right text-xs font-semibold text-slate-600 tabular-nums">
                      {item.time || '—'}
                    </div>
                    <span
                      className={`relative z-10 mt-4 h-2.5 w-2.5 rounded-full shrink-0 ring-4 ring-white ${
                        item.kind === 'meeting' ? 'bg-brand' : 'bg-amber-500'
                      }`}
                      aria-hidden="true"
                    />
                    <div
                      className={`flex-1 min-w-0 rounded-xl border p-3 flex items-center justify-between gap-3 transition-colors ${
                        isNext ? 'border-brand/40 bg-brand-light/60' : 'border-line bg-white hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectLead(item.leadId)}
                        className="min-w-0 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded"
                      >
                        <div className="flex items-center gap-2">
                          {item.kind === 'meeting' ? (
                            <span className="badge badge-blue">Meeting</span>
                          ) : (
                            <span className="badge badge-amber">{item.title}</span>
                          )}
                          {isNext && <span className="text-xs font-semibold text-brand">Up next</span>}
                        </div>
                        <div className="text-sm font-semibold text-ink truncate mt-1">
                          {item.company}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {item.kind === 'meeting' ? item.title : item.notes || 'Follow-up'}
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.kind === 'meeting' && item.link && (
                          <a
                            href={item.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Join meeting with ${item.company}`}
                            className="btn btn-primary btn-sm"
                          >
                            <Video className="w-3.5 h-3.5" aria-hidden="true" />
                            Join
                          </a>
                        )}
                        {item.kind === 'followup' && (
                          <>
                            {item.phone && (
                              <a href={`tel:${digits(item.phone)}`} aria-label={`Call ${item.company}`}
                                className="p-2 rounded-lg border border-line bg-white hover:bg-brand-light text-slate-600 hover:text-brand transition-colors">
                                <Phone className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                            )}
                            {item.phone && (
                              <a href={`https://wa.me/${digits(item.phone).replace('+', '')}`} target="_blank" rel="noopener noreferrer"
                                aria-label={`WhatsApp ${item.company}`}
                                className="p-2 rounded-lg border border-line bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 transition-colors">
                                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => completeFollowUp(item.id, 'Completed from My Day')}
                              aria-label={`Mark follow-up with ${item.company} done`}
                              className="p-2 rounded-lg border border-line bg-white hover:bg-emerald-50 hover:border-emerald-200 text-slate-600 hover:text-emerald-600 transition-colors cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Needs attention */}
        <div className="lg:col-span-2 space-y-4">
          <section className="card p-5" aria-labelledby="overdue-title">
            <div className="section-header">
              <div className="flex items-center gap-2">
                <AlertCircle className={`w-4 h-4 ${overdue.length ? 'text-red-500' : 'text-slate-400'}`} aria-hidden="true" />
                <h2 id="overdue-title" className="section-title">Overdue</h2>
              </div>
              {overdue.length > 0 && <span className="badge badge-red">{overdue.length}</span>}
            </div>
            {overdue.length === 0 ? (
              <p className="text-sm text-slate-600 py-3">Nothing overdue. Nice work.</p>
            ) : (
              <ul className="space-y-2">
                {overdue.slice(0, 4).map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg border border-red-100 bg-red-50/50 px-3 py-2">
                    <button type="button" onClick={() => onSelectLead(f.leadId)} className="min-w-0 text-left cursor-pointer">
                      <div className="text-sm font-semibold text-ink truncate">{f.leadCompany}</div>
                      <div className="text-xs text-red-700">
                        {fuAction(f)} · {daysAgo(f.dueDate, todayStr)}d overdue
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => completeFollowUp(f.id, 'Completed from My Day')}
                      aria-label={`Mark overdue follow-up with ${f.leadCompany} done`}
                      className="p-2 rounded-lg border border-line bg-white hover:bg-emerald-50 text-slate-600 hover:text-emerald-600 cursor-pointer shrink-0"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
                {overdue.length > 4 && <li className="text-xs text-slate-600 text-center pt-1">+{overdue.length - 4} more in Follow-ups</li>}
              </ul>
            )}
          </section>

          <section className="card p-5" aria-labelledby="hot-title">
            <div className="section-header">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-orange-500" aria-hidden="true" />
                <h2 id="hot-title" className="section-title">Hot leads</h2>
              </div>
            </div>
            {hotLeads.length === 0 ? (
              <p className="text-sm text-slate-600 py-3">No high-priority leads right now.</p>
            ) : (
              <ul className="space-y-1">
                {hotLeads.map((l) => (
                  <li key={l.id}>
                    <button
                      type="button"
                      onClick={() => onSelectLead(l.id)}
                      className="w-full flex items-center justify-between gap-3 rounded-lg px-2 py-2 hover:bg-slate-50 text-left cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink truncate">{l.company}</div>
                        <div className="text-xs text-slate-600 flex items-center gap-1 truncate">
                          <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                          {l.city}{l.country ? `, ${l.country}` : ''}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-semibold text-ink">{formatCurrency(l.dealValue || 0)}</div>
                        <div className="text-xs text-slate-600">{l.probability}% likely</div>
                      </div>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* ── Pipeline snapshot ── */}
      <section className="card p-5" aria-labelledby="pipe-title">
        <div className="section-header">
          <h2 id="pipe-title" className="section-title">My pipeline</h2>
          <button onClick={onOpenPipeline} className="btn btn-secondary btn-sm">
            Open board <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
        <div className="space-y-2.5">
          {stageCounts.map((s) => (
            <div key={s.key} className="flex items-center gap-3">
              <div className="w-24 shrink-0 text-xs font-medium text-slate-700">{s.label}</div>
              <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden" role="img" aria-label={`${s.label}: ${s.count} leads`}>
                <div className={`h-full rounded-full ${s.bar}`} style={{ width: `${(s.count / maxCount) * 100}%` }} />
              </div>
              <div className="w-8 text-right text-xs font-semibold text-ink tabular-nums">{s.count}</div>
              <div className="hidden sm:block w-28 text-right text-xs text-slate-600 tabular-nums">{formatCurrency(s.value)}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Date range & export (applies to KPIs and pipeline above) ── */}
      <CommandCenterDateExportBar
        leads={filteredLeads}
        onDateRangeChange={handleDateRangeChange}
        filteredCount={filteredLeads.length}
        totalCount={accessibleLeads.length}
      />

      <Suspense fallback={<div className="h-[380px] rounded-xl bg-slate-200/70 animate-pulse" role="status" aria-label="Loading map" />}>
        <AllClientsMap leads={accessibleLeads} onSelectLead={onSelectLead} height="380px" />
      </Suspense>

      <RecentActivityFeed
        activities={activities.filter((a) => accessibleLeads.some((l) => l.id === a.leadId))}
        leads={accessibleLeads}
        onSelectLead={onSelectLead}
        maxItems={10}
        title="Recent activity"
      />

      <MorningBriefModal isOpen={showMorningBriefModal} onClose={() => setShowMorningBriefModal(false)} />
    </div>
  );
};
