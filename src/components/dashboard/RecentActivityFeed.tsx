import React, { useState, useMemo } from 'react';
import {
  Activity as ActivityIcon,
  Calendar,
  CheckCircle2,
  Phone,
  MessageCircle,
  Mail,
  DollarSign,
  TrendingUp,
  FileText,
  Clock,
  UserCheck,
  Building,
  Filter,
  ArrowUpRight,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { Activity, Lead } from '../../types';
import { formatRelativeTime, formatDate } from '../../utils/timezone';

interface RecentActivityFeedProps {
  activities: Activity[];
  leads: Lead[];
  onSelectLead?: (leadId: string) => void;
  maxItems?: number;
  title?: string;
  showFilters?: boolean;
}

export const RecentActivityFeed: React.FC<RecentActivityFeedProps> = ({
  activities,
  leads,
  onSelectLead,
  maxItems = 10,
  title = 'Live Telemetry & Activity Feed',
  showFilters = true,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');

  // Map lead lookup for quick company and person details
  const leadMap = useMemo(() => {
    const map = new Map<string, Lead>();
    leads.forEach((l) => map.set(l.id, l));
    return map;
  }, [leads]);

  // Filter activities
  const filteredActivities = useMemo(() => {
    let list = [...activities];

    if (filterType === 'STATUS') {
      list = list.filter((a) => a.type === 'STATUS_CHANGE' || a.type === 'STAGE_CHANGE');
    } else if (filterType === 'MEETINGS') {
      list = list.filter((a) => a.type === 'MEETING');
    } else if (filterType === 'FOLLOWUPS') {
      list = list.filter((a) => a.type === 'FOLLOW_UP' || a.type === 'TASK_COMPLETED');
    } else if (filterType === 'COMMS') {
      list = list.filter((a) => a.type === 'CALL' || a.type === 'WHATSAPP' || a.type === 'EMAIL');
    }

    // Sort newest first
    return list.sort((a, b) => {
      const timeA = new Date(a.createdAt || a.timestamp || 0).getTime();
      const timeB = new Date(b.createdAt || b.timestamp || 0).getTime();
      return timeB - timeA;
    });
  }, [activities, filterType]);

  const displayedActivities = filteredActivities.slice(0, maxItems);

  // Activity Visual Configuration
  const getActivityBadge = (type: Activity['type']) => {
    switch (type) {
      case 'STAGE_CHANGE':
        return {
          icon: TrendingUp,
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dot: 'bg-emerald-500',
          label: 'Stage Moved',
        };
      case 'STATUS_CHANGE':
        return {
          icon: Sparkles,
          bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          dot: 'bg-indigo-500',
          label: 'Status Change',
        };
      case 'MEETING':
        return {
          icon: Calendar,
          bg: 'bg-violet-50 text-violet-700 border-violet-200',
          dot: 'bg-violet-500',
          label: 'Meeting',
        };
      case 'FOLLOW_UP':
      case 'TASK_COMPLETED':
        return {
          icon: CheckCircle2,
          bg: 'bg-amber-50 text-amber-700 border-amber-200',
          dot: 'bg-amber-500',
          label: 'Follow-up Done',
        };
      case 'CALL':
        return {
          icon: Phone,
          bg: 'bg-blue-50 text-blue-700 border-blue-200',
          dot: 'bg-blue-500',
          label: 'Call Logged',
        };
      case 'WHATSAPP':
        return {
          icon: MessageCircle,
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          dot: 'bg-emerald-600',
          label: 'WhatsApp',
        };
      case 'EMAIL':
        return {
          icon: Mail,
          bg: 'bg-sky-50 text-sky-700 border-sky-200',
          dot: 'bg-sky-500',
          label: 'Email',
        };
      case 'PRICE_UPDATE':
      case 'PRICING_UPDATE':
        return {
          icon: DollarSign,
          bg: 'bg-teal-50 text-teal-700 border-teal-200',
          dot: 'bg-teal-500',
          label: 'Pricing Pitch',
        };
      case 'ASSIGNMENT':
        return {
          icon: UserCheck,
          bg: 'bg-purple-50 text-purple-700 border-purple-200',
          dot: 'bg-purple-500',
          label: 'Reassigned',
        };
      default:
        return {
          icon: FileText,
          bg: 'bg-slate-50 text-slate-700 border-slate-200',
          dot: 'bg-slate-500',
          label: 'Activity',
        };
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
      {/* Header and Quick Category Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-[#0F1115] text-brand flex items-center justify-center shrink-0">
            <ActivityIcon className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900 tracking-tight">{title}</h3>
              <span className="flex h-2 w-2 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Live chronological updates on lead progression, meetings, and follow-ups
            </p>
          </div>
        </div>

        {/* Category Filter Pills */}
        {showFilters && (
          <div className="flex flex-wrap items-center gap-1 self-start sm:self-auto bg-slate-100 p-1 rounded-xl">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'STATUS', label: 'Status & Stages' },
              { id: 'MEETINGS', label: 'Meetings' },
              { id: 'FOLLOWUPS', label: 'Follow-ups' },
              { id: 'COMMS', label: 'Outreach' },
            ].map((f) => {
              const isActive = filterType === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => setFilterType(f.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-slate-900 shadow-2xs font-bold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Feed List */}
      <div className="relative pl-4 space-y-3.5 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
        {displayedActivities.length === 0 ? (
          <div className="py-8 text-center">
            <ActivityIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-semibold text-slate-500">No activity recorded matching this category.</p>
            <p className="text-xs text-slate-500 mt-0.5">As leads progress, meetings are booked, and calls are logged, they will appear here live.</p>
          </div>
        ) : (
          displayedActivities.map((act) => {
            const badge = getActivityBadge(act.type);
            const BadgeIcon = badge.icon;
            const targetLead = leadMap.get(act.leadId);
            const timeDisplay = formatRelativeTime(act.createdAt || act.timestamp || new Date().toISOString());

            return (
              <div key={act.id} className="relative group">
                {/* Timeline Node Dot */}
                <div
                  className={`absolute -left-4 top-2 w-2.5 h-2.5 rounded-full border-2 border-white shadow-2xs ${badge.dot}`}
                />

                <div className="p-3.5 bg-slate-50/80 hover:bg-slate-50 rounded-xl border border-slate-200/70 hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold border ${badge.bg}`}
                      >
                        <BadgeIcon className="w-3 h-3" />
                        <span>{badge.label}</span>
                      </span>

                      {/* Associated Lead Company Tag */}
                      {targetLead ? (
                        <button
                          onClick={() => onSelectLead?.(targetLead.id)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-bold bg-white text-slate-900 border border-slate-200 hover:border-slate-900 transition-colors cursor-pointer group/lead"
                        >
                          <Building className="w-3 h-3 text-brand" />
                          <span className="group-hover/lead:underline">{targetLead.company}</span>
                          <ArrowUpRight className="w-2.5 h-2.5 text-slate-500" />
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-slate-700">Company Opportunity</span>
                      )}

                      <span className="text-xs text-slate-500">·</span>
                      <span className="text-xs text-slate-500 tabular-nums">{timeDisplay}</span>
                    </div>

                    {/* Headline and Description */}
                    <div className="text-xs font-semibold text-slate-900 pt-0.5">
                      {act.title || badge.label}
                    </div>

                    <p className="text-xs text-slate-600 leading-relaxed font-normal">
                      {act.description}
                    </p>
                  </div>

                  {/* Right side: Rep Attribution badge */}
                  <div className="shrink-0 flex items-center gap-1 text-xs text-slate-500 sm:self-center font-medium bg-white px-2.5 py-1 rounded-lg border border-slate-200/80">
                    <UserCheck className="w-3.5 h-3.5 text-slate-500" />
                    <span>{act.userName}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
