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
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { Activity, Lead } from '../../types';
import { formatRelativeTime } from '../../utils/timezone';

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
  title = 'Recent activity',
  showFilters = true,
}) => {
  const [filterType, setFilterType] = useState<string>('ALL');
  const [shown, setShown] = useState(maxItems);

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

  const displayedActivities = filteredActivities.slice(0, shown);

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
    <section className="card" aria-labelledby="activity-title">
      <div className="p-5 pb-3">
        <div className="flex items-center gap-2">
          <h2 id="activity-title" className="section-title">{title}</h2>
          <span className="flex h-2 w-2 relative" title="Updates live" aria-hidden="true">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
        </div>
        <p className="section-subtitle">Stage moves, meetings, follow-ups and calls as they happen.</p>

        {showFilters && (
          <div role="group" aria-label="Filter activity" className="mt-3 flex gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto relative">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'STATUS', label: 'Stages' },
              { id: 'MEETINGS', label: 'Meetings' },
              { id: 'FOLLOWUPS', label: 'Follow-ups' },
              { id: 'COMMS', label: 'Outreach' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filterType === f.id}
                onClick={() => { setFilterType(f.id); setShown(maxItems); }}
                className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  filterType === f.id ? 'bg-white text-ink font-semibold shadow-[0_1px_2px_rgba(11,23,48,0.12)]' : 'text-slate-600 font-medium hover:text-ink'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {displayedActivities.length === 0 ? (
        <div className="px-5 pb-8 pt-4 text-center">
          <ActivityIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-semibold text-slate-700">Nothing here yet</p>
          <p className="text-sm text-slate-600 mt-0.5">Activity shows up as leads move, meetings are booked and calls are logged.</p>
        </div>
      ) : (
        <ul className="px-5 pb-2">
          {displayedActivities.map((act, i) => {
            const badge = getActivityBadge(act.type);
            const BadgeIcon = badge.icon;
            const targetLead = leadMap.get(act.leadId);
            const time = formatRelativeTime(act.createdAt || act.timestamp || new Date().toISOString());
            return (
              <li key={act.id} className="relative flex gap-3 pb-4" style={{ animation: `ston-rise 360ms cubic-bezier(0.2,0.7,0.2,1) ${Math.min(i, 8) * 40}ms backwards` }}>
                {i < displayedActivities.length - 1 && <span className="absolute left-[15px] top-8 bottom-0 w-px bg-line" aria-hidden="true" />}
                <span className={`relative z-[1] w-8 h-8 rounded-full border flex items-center justify-center shrink-0 ${badge.bg}`} title={badge.label}>
                  <BadgeIcon className="w-4 h-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm text-ink leading-snug">
                    <span className="font-semibold">{act.title || badge.label}</span>
                    {targetLead && (
                      <>
                        {' '}<span className="text-slate-500">·</span>{' '}
                        <button type="button" onClick={() => onSelectLead?.(targetLead.id)} className="font-medium text-brand hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm">
                          {targetLead.company}
                        </button>
                      </>
                    )}
                  </p>
                  {act.description && <p className="text-sm text-slate-600 mt-0.5 line-clamp-2">{act.description}</p>}
                  <p className="text-xs text-slate-600 mt-1">{act.userName} · <span className="tabular-nums">{time}</span></p>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {filteredActivities.length > shown && (
        <div className="px-5 pb-5">
          <button type="button" onClick={() => setShown((n) => n + maxItems)} className="btn btn-secondary btn-sm w-full">
            Show {Math.min(maxItems, filteredActivities.length - shown)} more
          </button>
        </div>
      )}
    </section>
  );
};
