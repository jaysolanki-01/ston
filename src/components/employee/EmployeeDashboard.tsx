import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  Plus,
  ArrowRight,
  Video,
  Mail,
  Sparkles,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { AllClientsMap } from '../dashboard/AllClientsMap';
import { CommandCenterDateExportBar, DateFilterPreset } from '../dashboard/CommandCenterDateExportBar';
import { RecentActivityFeed } from '../dashboard/RecentActivityFeed';
import { MorningBriefModal } from '../common/MorningBriefModal';

interface EmployeeDashboardProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
  onScheduleFollowUp: () => void;
  onScheduleMeeting: () => void;
  onOpenPipeline: () => void;
}

export const EmployeeDashboard: React.FC<EmployeeDashboardProps> = ({
  onSelectLead,
  onAddLead,
  onScheduleFollowUp,
  onScheduleMeeting,
  onOpenPipeline,
}) => {
  const { currentUser } = useAuth();
  const { accessibleLeads, accessibleFollowUps, accessibleMeetings, activities, completeFollowUp } = useCRMData();

  const userName = currentUser?.name ? currentUser.name.split(' ')[0] : 'Sales Executive';
  const todayStr = new Date().toISOString().split('T')[0];

  const [dateFilterPreset, setDateFilterPreset] = useState<DateFilterPreset>('ALL_TIME');
  const [dateStart, setDateStart] = useState<string>('');
  const [dateEnd, setDateEnd] = useState<string>('');
  const [showMorningBriefModal, setShowMorningBriefModal] = useState(false);

  const handleDateRangeChange = (preset: DateFilterPreset, start: string, end: string) => {
    setDateFilterPreset(preset);
    setDateStart(start);
    setDateEnd(end);
  };

  // Date-filtered leads for this rep
  const filteredLeads = accessibleLeads.filter((l) => {
    if (dateFilterPreset !== 'ALL_TIME' && dateStart && dateEnd) {
      const leadDate = (l.createdAt || '').slice(0, 10);
      if (leadDate < dateStart || leadDate > dateEnd) {
        return false;
      }
    }
    return true;
  });

  // My KPIs
  const myActiveLeads = filteredLeads.filter((l) => l.stage !== 'WON' && l.stage !== 'LOST');
  const myPipelineValue = myActiveLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
  const myWonLeads = filteredLeads.filter((l) => l.stage === 'WON');
  const myWonRevenue = myWonLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);

  // Today's Workload
  const todayFollowUps = accessibleFollowUps.filter((f) => f.dueDate === todayStr && f.status === 'PENDING');
  const overdueFollowUps = accessibleFollowUps.filter(
    (f) => f.dueDate < todayStr && f.status !== 'COMPLETED'
  );
  const todayMeetings = accessibleMeetings.filter((m) => m.date === todayStr);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-brand uppercase tracking-wider mb-0.5">My Workspace</p>
          <h1 className="page-title text-xl">Good morning, {userName}</h1>
          <p className="page-description">Your leads, follow-ups and meetings — all in one place.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setShowMorningBriefModal(true)} className="btn btn-secondary btn-md">
            <Mail className="w-4 h-4" />
            Morning Brief
          </button>
          <button onClick={onAddLead} className="btn btn-dark btn-md">
            <Plus className="w-4 h-4 text-brand" />
            Add Lead
          </button>
          <button onClick={onScheduleFollowUp} className="btn btn-secondary btn-md">
            <Clock className="w-4 h-4" />
            Follow-up
          </button>
          <button onClick={onScheduleMeeting} className="btn btn-secondary btn-md">
            <Calendar className="w-4 h-4" />
            Meeting
          </button>
        </div>
      </div>

      {/* Date Range Selector & Data Export Tool */}
      <CommandCenterDateExportBar
        leads={filteredLeads}
        onDateRangeChange={handleDateRangeChange}
        filteredCount={filteredLeads.length}
        totalCount={accessibleLeads.length}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="stat-card">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Pipeline</span>
          <div className="text-xl font-mono font-bold text-slate-900">{formatCurrency(myPipelineValue)}</div>
          <div className="text-xs text-slate-500">{myActiveLeads.length} opportunities</div>
        </div>
        <div className="stat-card border-emerald-200 bg-emerald-50/30">
          <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Won Revenue</span>
          <div className="text-xl font-mono font-bold text-emerald-800">{formatCurrency(myWonRevenue)}</div>
          <div className="text-xs text-emerald-600">{myWonLeads.length} deals closed</div>
        </div>
        <div className="stat-card border-amber-200 bg-amber-50/30">
          <span className="text-xs font-semibold text-amber-700 uppercase tracking-wide">Follow-ups Today</span>
          <div className="text-xl font-mono font-bold text-amber-900">{todayFollowUps.length}</div>
          <div className="text-xs text-amber-600">Calls & messages due</div>
        </div>
        <div className="stat-card border-red-200 bg-red-50/30">
          <span className="text-xs font-semibold text-red-700 uppercase tracking-wide">Overdue</span>
          <div className="text-xl font-mono font-bold text-red-800">{overdueFollowUps.length}</div>
          <div className="text-xs text-red-600">Immediate action needed</div>
        </div>
      </div>

      {/* Today's Workload */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card p-5 space-y-3">
          <div className="section-header">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-amber-500" />
              <h3 className="section-title">Today&apos;s Follow-ups</h3>
            </div>
            <span className="badge badge-amber">{todayFollowUps.length} due</span>
          </div>
          <div className="space-y-2">
            {todayFollowUps.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">All caught up — no follow-ups due today.</p>
            ) : (
              todayFollowUps.map((fu) => (
                <div key={fu.id} onClick={() => onSelectLead(fu.leadId)}
                  className="p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="badge badge-dark text-xs px-1.5 py-0.5">{fu.action}</span>
                      <span className="text-xs font-semibold text-slate-900 truncate">{fu.leadCompany}</span>
                    </div>
                    <p className="text-xs text-slate-500 truncate">{fu.notes || fu.leadName}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-semibold text-amber-700">{fu.dueTime}</span>
                    <button onClick={(e) => { e.stopPropagation(); completeFollowUp(fu.id, 'Completed via dashboard'); }}
                      className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-200 hover:text-emerald-600 text-slate-500 transition-colors cursor-pointer">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card p-5 space-y-3">
          <div className="section-header">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-500" />
              <h3 className="section-title">Today&apos;s Meetings</h3>
            </div>
            <span className="badge badge-blue">{todayMeetings.length} calls</span>
          </div>
          <div className="space-y-2">
            {todayMeetings.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No meetings today. Good time for prospecting!</p>
            ) : (
              todayMeetings.map((m) => (
                <div key={m.id} onClick={() => onSelectLead(m.leadId)}
                  className="p-3 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors cursor-pointer flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{m.title}</div>
                    <div className="text-xs text-slate-500">{m.leadCompany}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-xs font-semibold text-blue-600">{m.time}</span>
                    {m.googleMeetUrl && (
                      <a href={m.googleMeetUrl} target="_blank" rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="p-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-600 transition-colors">
                        <Video className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Pipeline CTA */}
      <div className="card p-5 flex items-center justify-between gap-4">
        <div>
          <h3 className="section-title">My Pipeline</h3>
          <p className="section-subtitle">{myActiveLeads.length} active prospects · {formatCurrency(myPipelineValue)}</p>
        </div>
        <button onClick={onOpenPipeline} className="btn btn-secondary btn-md shrink-0">
          Open Pipeline
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Employee Client Locations Map */}
      <AllClientsMap
        leads={accessibleLeads}
        onSelectLead={onSelectLead}
        height="380px"
      />

      {/* Live Recent Activity Feed */}
      <RecentActivityFeed
        activities={activities.filter((a) =>
          accessibleLeads.some((l) => l.id === a.leadId)
        )}
        leads={accessibleLeads}
        onSelectLead={onSelectLead}
        maxItems={10}
        title="My Live Opportunity Activity Feed"
      />

      {/* Automated Morning Daily Brief Modal */}
      <MorningBriefModal
        isOpen={showMorningBriefModal}
        onClose={() => setShowMorningBriefModal(false)}
      />
    </div>
  );
};
