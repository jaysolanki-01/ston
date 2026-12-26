import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Bell, BellOff, Calendar, CheckCheck, CheckCircle2, Clock, Info, UserPlus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Notification } from '../../types';
import { timeAgo } from '../../utils/dates';
import { EmptyState } from '../common/EmptyState';

const KIND: Record<Notification['type'], { icon: LucideIcon; tone: string; view?: string }> = {
  FOLLOW_UP: { icon: Clock, tone: 'bg-amber-50 text-amber-600', view: 'followups' },
  MEETING: { icon: Calendar, tone: 'bg-blue-50 text-blue-600', view: 'meetings' },
  APPROVAL: { icon: AlertCircle, tone: 'bg-orange-50 text-orange-600', view: 'team' },
  DEAL_WON: { icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600', view: 'pipeline' },
  ASSIGNMENT: { icon: UserPlus, tone: 'bg-violet-50 text-violet-600', view: 'leads' },
  ALERT: { icon: AlertCircle, tone: 'bg-red-50 text-red-600' },
  SYSTEM: { icon: Info, tone: 'bg-slate-100 text-slate-600' },
};

interface Props {
  onNavigate: (view: string) => void;
}

export const NotificationCenter: React.FC<Props> = ({ onNavigate }) => {
  const { currentUser, isAdmin } = useAuth();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useCRMData();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const rootRef = useRef<HTMLDivElement>(null);
  const bellRef = useRef<HTMLButtonElement>(null);

  // Only what is addressed to you (admins see everything, as the unread count already does).
  const mine = useMemo(
    () => notifications
      .filter((n) => isAdmin || n.userId === currentUser?.id)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [notifications, isAdmin, currentUser?.id]
  );
  const unread = mine.filter((n) => !n.read);
  const shown = (tab === 'unread' ? unread : mine).slice(0, 30);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setOpen(false); bellRef.current?.focus(); }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const openItem = (n: Notification) => {
    markNotificationRead(n.id);
    const view = KIND[n.type]?.view;
    if (view) { onNavigate(view); setOpen(false); }
  };

  return (
    <div className="relative" ref={rootRef}>
      <button
        ref={bellRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={`Notifications${unread.length > 0 ? `, ${unread.length} unread` : ''}`}
        aria-haspopup="true"
        aria-expanded={open}
        className="btn btn-ghost btn-sm p-1.5 relative"
      >
        <Bell className="w-[18px] h-[18px]" aria-hidden="true" />
        {unread.length > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-brand text-white text-[10px] font-bold leading-4 text-center ring-2 ring-white tabular-nums">
            {unread.length > 9 ? '9+' : unread.length}
          </span>
        )}
      </button>

      {open && (
        <div
          role="region"
          aria-label="Notifications"
          className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-[24rem] bg-white rounded-xl border border-line shadow-[0_12px_40px_rgba(11,23,48,0.16)] z-50 overflow-hidden origin-top-right animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="flex items-center justify-between gap-3 px-4 pt-3.5">
            <h2 className="text-sm font-semibold text-ink">Notifications</h2>
            <button
              type="button"
              onClick={markAllNotificationsRead}
              disabled={unread.length === 0}
              className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline disabled:text-slate-400 disabled:no-underline disabled:cursor-default cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" aria-hidden="true" /> Mark all read
            </button>
          </div>

          <div role="tablist" aria-label="Filter notifications" className="flex gap-4 px-4 mt-1 border-b border-line">
            {([['all', `All (${mine.length})`], ['unread', `Unread (${unread.length})`]] as const).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`-mb-px py-2 text-xs font-semibold border-b-2 cursor-pointer ${tab === id ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="max-h-[min(24rem,60vh)] overflow-y-auto">
            {shown.length === 0 ? (
              <EmptyState
                compact
                icon={tab === 'unread' ? CheckCheck : BellOff}
                tone={tab === 'unread' ? 'green' : 'slate'}
                title={tab === 'unread' ? 'You’re all caught up' : 'No notifications yet'}
                description={tab === 'unread' ? 'Nothing new since you last checked.' : 'Follow-ups, meetings and approvals will show up here.'}
              />
            ) : (
              <ul className="divide-y divide-line">
                {shown.map((n) => {
                  const k = KIND[n.type] ?? KIND.SYSTEM;
                  const Icon = k.icon;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => openItem(n)}
                        className={`w-full flex items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand cursor-pointer ${n.read ? '' : 'bg-brand-light/40'}`}
                      >
                        <span className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${k.tone}`} aria-hidden="true">
                          <Icon className="w-4 h-4" />
                        </span>
                        <span className="flex-1 min-w-0">
                          <span className={`block text-sm text-ink truncate ${n.read ? 'font-medium' : 'font-semibold'}`}>{n.title}</span>
                          <span className="block text-xs text-slate-600 mt-0.5 line-clamp-2">{n.message}</span>
                          <span className="block text-xs text-slate-500 mt-1">{timeAgo(n.createdAt)}</span>
                        </span>
                        {!n.read && (
                          <>
                            <span className="mt-1.5 w-2 h-2 rounded-full bg-brand shrink-0" aria-hidden="true" />
                            <span className="sr-only">Unread</span>
                          </>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
