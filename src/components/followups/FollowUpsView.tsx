import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlarmClockCheck,
  CalendarCheck,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  Search,
  SearchX,
  Send,
  Users,
  X,
  CalendarPlus,
  MessagesSquare,
  Tag,
  type LucideIcon,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { FollowUp, Lead } from '../../types';
import { EmptyState } from '../common/EmptyState';
import { daysAgo, formatTime12, localDateStr } from '../../utils/dates';
import { usePersistentState } from '../../utils/usePersistentState';

interface FollowUpsViewProps {
  onScheduleFollowUp: () => void;
  onAddLead?: () => void;
  onSelectLead: (leadId: string) => void;
}

type Tab = 'overdue' | 'today' | 'upcoming' | 'done';

const ACTION_ICON: Record<string, LucideIcon> = {
  Call: Phone,
  WhatsApp: MessageCircle,
  Email: Mail,
  'Send Proposal': Send,
  'Send Catalogue': FileText,
  'Schedule Meeting': CalendarPlus,
  'Price Follow-up': Tag,
  'Internal Discussion': MessagesSquare,
};

const isOpen = (f: FollowUp) => f.status === 'PENDING' || f.status === 'OVERDUE';
const dueAt = (f: FollowUp) => {
  const [y, mo, d] = f.dueDate.split('-').map(Number);
  const [h, mi] = (f.dueTime || '0:0').split(':').map(Number);
  return new Date(y, (mo || 1) - 1, d || 1, h || 0, mi || 0).getTime();
};
const digits = (s?: string) => (s || '').replace(/[^\d+]/g, '');

const dayLabel = (date: string, today: string) => {
  const diff = -daysAgo(date, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
};

const PRIORITY_BADGE: Record<string, string> = { URGENT: 'badge-red', HIGH: 'badge-amber' };

/** "Snooze" menu: move a follow-up to a later day. */
const SnoozeMenu: React.FC<{ fu: FollowUp; today: string; onPick: (date: string) => void }> = ({ fu, today, onPick }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  const plus = (n: number) => { const d = new Date(today + 'T00:00:00'); d.setDate(d.getDate() + n); return localDateStr(d); };
  const options = [
    { label: 'Tomorrow', date: plus(1) },
    { label: 'In 3 days', date: plus(3) },
    { label: 'Next week', date: plus(7) },
  ];
  return (
    <div ref={ref} className="relative">
      <button ref={btn} type="button" onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="btn btn-ghost btn-sm">
        <AlarmClockCheck className="w-3.5 h-3.5" aria-hidden="true" /> Snooze<span className="sr-only"> {fu.action} for {fu.leadCompany}</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 w-44 bg-white rounded-xl border border-line shadow-[0_12px_40px_rgba(11,23,48,0.16)] z-30 overflow-hidden animate-in fade-in zoom-in-95 duration-150 origin-top-right">
          {options.map((o) => (
            <button key={o.label} role="menuitem" type="button" onClick={() => { setOpen(false); onPick(o.date); }}
              className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm text-left text-slate-700 cursor-pointer hover:bg-slate-50 focus-visible:outline-none focus-visible:bg-slate-50">
              {o.label}
              <span className="text-xs text-slate-500 tabular-nums">{new Date(o.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export const FollowUpsView: React.FC<FollowUpsViewProps> = ({ onScheduleFollowUp, onAddLead, onSelectLead }) => {
  const { accessibleFollowUps, completeFollowUp, rescheduleFollowUp, accessibleLeads } = useCRMData();
  const { isAdmin } = useAuth();

  const [tab, setTab] = usePersistentState<Tab>('followups.tab', 'today');
  const [query, setQuery] = usePersistentState('followups.q', '');
  const [rep, setRep] = usePersistentState('followups.rep', 'ALL');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  const [doneFor, setDoneFor] = useState<FollowUp | null>(null);
  const [outcome, setOutcome] = useState('');
  const [toast, setToast] = useState('');
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    if (!doneFor) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') setDoneFor(null); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [doneFor]);

  const today = localDateStr(new Date(now));
  const weekEnd = localDateStr(new Date(now + 7 * 864e5));
  const leadById = useMemo(() => new Map<string, Lead>(accessibleLeads.map((l) => [l.id, l])), [accessibleLeads]);
  const reps = useMemo(() => Array.from(new Set(accessibleFollowUps.map((f) => f.userName).filter(Boolean))).sort(), [accessibleFollowUps]);

  const matches = (f: FollowUp) => {
    if (rep !== 'ALL' && f.userName !== rep) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [f.leadCompany, f.leadName, f.action, f.notes, f.userName].some((v) => (v || '').toLowerCase().includes(q));
  };
  const scoped = accessibleFollowUps.filter(matches);
  const asc = (a: FollowUp, b: FollowUp) => dueAt(a) - dueAt(b);
  const buckets: Record<Tab, FollowUp[]> = {
    overdue: scoped.filter((f) => isOpen(f) && f.dueDate < today).sort(asc),
    today: scoped.filter((f) => isOpen(f) && f.dueDate === today).sort(asc),
    upcoming: scoped.filter((f) => isOpen(f) && f.dueDate > today).sort(asc),
    done: scoped.filter((f) => f.status === 'COMPLETED').sort((a, b) => (b.completedAt || '').localeCompare(a.completedAt || '')),
  };
  const list = buckets[tab];

  const all = accessibleFollowUps;
  const nOverdue = all.filter((f) => isOpen(f) && f.dueDate < today).length;
  const nToday = all.filter((f) => isOpen(f) && f.dueDate === today).length;
  const nWeek = all.filter((f) => isOpen(f) && f.dueDate > today && f.dueDate <= weekEnd).length;
  const weekStart = localDateStr(new Date(now - 6 * 864e5));
  const nDoneWeek = all.filter((f) => f.status === 'COMPLETED' && (f.completedAt || '').slice(0, 10) >= weekStart).length;

  const filtersOn = query !== '' || rep !== 'ALL';
  const clearFilters = () => { setQuery(''); setRep('ALL'); };

  const finish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!doneFor) return;
    completeFollowUp(doneFor.id, outcome.trim());
    setToast(`Marked done: ${doneFor.action} · ${doneFor.leadCompany}`);
    setDoneFor(null);
    setOutcome('');
  };

  const when = (f: FollowUp): { label: string; tone: string } | null => {
    if (!isOpen(f)) return null;
    if (f.dueDate < today) {
      const d = daysAgo(f.dueDate, today);
      return { label: d === 1 ? 'Due yesterday' : `${d} days overdue`, tone: 'badge-red' };
    }
    if (f.dueDate === today) {
      const mins = Math.round((dueAt(f) - now) / 60000);
      if (mins < -1) return { label: mins > -60 ? `${-mins} min late` : `${Math.round(-mins / 60)} h late`, tone: 'badge-amber' };
      if (mins <= 60) return { label: mins <= 1 ? 'Due now' : `In ${mins} min`, tone: 'badge-blue' };
      return null;
    }
    return null;
  };

  const renderRow = (f: FollowUp) => {
    const Icon = ACTION_ICON[f.action] || Clock;
    const lead = leadById.get(f.leadId);
    const phone = digits(lead?.phone || f.leadPhone);
    const wa = digits(lead?.whatsapp || lead?.phone || f.leadPhone).replace('+', '');
    const open = isOpen(f);
    const w = when(f);
    return (
      <li key={f.id} className="flex flex-col sm:flex-row gap-x-4 gap-y-2 px-4 sm:px-5 py-4">
        <div className={`hidden sm:flex w-9 h-9 rounded-xl items-center justify-center shrink-0 ${open && f.dueDate < today ? 'bg-red-50 text-red-600' : 'bg-brand-light text-brand'}`} aria-hidden="true">
          <Icon className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button type="button" onClick={() => onSelectLead(f.leadId)} className="text-sm font-semibold text-ink hover:text-brand text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm">
              {f.leadCompany}
            </button>
            <span className="text-sm text-slate-600">({f.leadName})</span>
            {w && <span className={`badge ${w.tone}`}>{w.label}</span>}
          </div>
          <div className="text-sm text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="inline-flex items-center gap-1 sm:hidden"><Icon className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />{f.action}</span>
            <span className="hidden sm:inline font-medium text-slate-700">{f.action}</span>
            <span className="inline-flex items-center gap-1 tabular-nums"><Clock className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />{tab === 'upcoming' || tab === 'done' || tab === 'overdue' ? `${dayLabel(f.dueDate, today)}, ` : ''}{formatTime12(f.dueTime)}</span>
            {f.priority && PRIORITY_BADGE[f.priority] && <span className={`badge ${PRIORITY_BADGE[f.priority]}`}>{f.priority === 'URGENT' ? 'Urgent' : 'High'}</span>}
            {isAdmin && f.userName && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />{f.userName}</span>}
          </div>
          {f.notes && <p className="text-sm text-slate-600 max-w-2xl">{f.notes}</p>}
          {f.completedNotes && (
            <p className="text-sm text-emerald-900 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 max-w-2xl"><span className="font-semibold">Outcome:</span> {f.completedNotes}</p>
          )}
        </div>

        <div className="flex items-center gap-1.5 sm:self-start shrink-0 flex-wrap">
          {open && phone && (
            <a href={`tel:${phone}`} className="btn btn-ghost btn-sm !px-2" aria-label={`Call ${f.leadCompany}`}><Phone className="w-4 h-4" aria-hidden="true" /></a>
          )}
          {open && wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm !px-2" aria-label={`WhatsApp ${f.leadCompany}`}><MessageCircle className="w-4 h-4" aria-hidden="true" /></a>
          )}
          {open ? (
            <>
              <SnoozeMenu fu={f} today={today} onPick={(date) => { rescheduleFollowUp(f.id, date); setToast(`Moved to ${dayLabel(date, today)}: ${f.action} · ${f.leadCompany}`); }} />
              <button type="button" onClick={() => { setDoneFor(f); setOutcome(''); }} className="btn btn-secondary btn-sm">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> Mark done<span className="sr-only"> {f.action} for {f.leadCompany}</span>
              </button>
            </>
          ) : f.status === 'COMPLETED' ? (
            <span className="badge badge-green">Done</span>
          ) : (
            <span className="badge badge-slate">Cancelled</span>
          )}
        </div>
      </li>
    );
  };

  const grouped = (items: FollowUp[]) => {
    const groups: { date: string; items: FollowUp[] }[] = [];
    items.forEach((f) => {
      const g = groups[groups.length - 1];
      if (g && g.date === f.dueDate) g.items.push(f);
      else groups.push({ date: f.dueDate, items: [f] });
    });
    return groups;
  };

  const tabs: { id: Tab; label: string; count: number; alert?: boolean }[] = [
    { id: 'overdue', label: 'Overdue', count: buckets.overdue.length, alert: buckets.overdue.length > 0 },
    { id: 'today', label: 'Today', count: buckets.today.length },
    { id: 'upcoming', label: 'Upcoming', count: buckets.upcoming.length },
    { id: 'done', label: 'Completed', count: buckets.done.length },
  ];

  const stat = (id: Tab, label: string, value: number, sub: string, hot = false) => (
    <button type="button" onClick={() => setTab(id)} className={`card lift text-left px-4 py-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${hot ? 'border-red-200' : ''}`}>
      <div className="text-sm font-medium text-slate-600">{label}</div>
      <div className={`text-2xl font-bold tabular-nums ${hot ? 'text-red-600' : 'text-ink'}`}>{value}</div>
      <div className="text-xs text-slate-600 truncate">{sub}</div>
    </button>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Follow-ups</h1>
          <p className="page-description">Reminders to call, message or send something, so no lead goes quiet.</p>
        </div>
        <button type="button" onClick={onScheduleFollowUp} className="btn btn-primary btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4" aria-hidden="true" /> Add follow-up
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stat('overdue', 'Overdue', nOverdue, nOverdue ? 'Needs attention now' : 'Nothing late', nOverdue > 0)}
        {stat('today', 'Due today', nToday, nToday ? 'Work through these first' : 'Clear for today')}
        {stat('upcoming', 'Next 7 days', nWeek, nWeek === 1 ? '1 follow-up' : `${nWeek} follow-ups`)}
        {stat('done', 'Done this week', nDoneWeek, 'Last 7 days')}
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-line px-2 lg:pr-3">
          <div role="tablist" aria-label="Follow-up lists" className="flex overflow-x-auto relative">
            {tabs.map((t) => (
              <button key={t.id} role="tab" id={`ft-${t.id}`} aria-selected={tab === t.id} aria-controls="ft-panel" onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-3 text-sm font-medium border-b-2 -mb-px whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:bg-slate-50 ${
                  tab === t.id ? (t.id === 'overdue' ? 'border-red-500 text-red-600 font-semibold' : 'border-brand text-brand font-semibold') : 'border-transparent text-slate-600 hover:text-ink'
                }`}>
                {t.label}
                <span className={`min-w-5 h-5 px-1.5 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center ${t.alert ? 'bg-red-100 text-red-700' : tab === t.id ? 'bg-brand-light text-brand' : 'bg-slate-100 text-slate-700'}`}>{t.count}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pb-2 lg:pb-0 px-1.5 lg:px-0">
            <div className="relative flex-1 lg:w-56">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
              <label htmlFor="fu-q" className="sr-only">Search follow-ups</label>
              <input id="fu-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search follow-ups" className="input pl-9" />
            </div>
            {isAdmin && reps.length > 1 && (
              <>
                <label htmlFor="fu-rep" className="sr-only">Filter by rep</label>
                <select id="fu-rep" value={rep} onChange={(e) => setRep(e.target.value)} className="select !w-auto">
                  <option value="ALL">Everyone</option>
                  {reps.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </>
            )}
            {filtersOn && (
              <button type="button" onClick={clearFilters} className="text-xs font-semibold text-slate-600 hover:text-red-600 cursor-pointer inline-flex items-center gap-1 whitespace-nowrap">
                <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear
              </button>
            )}
          </div>
        </div>

        <div id="ft-panel" role="tabpanel" aria-labelledby={`ft-${tab}`}>
          {list.length === 0 ? (
            filtersOn && accessibleFollowUps.length > 0 ? (
              <EmptyState compact icon={SearchX} tone="amber" title="No follow-ups match" description="Try a different search, or clear the filters." action={{ label: 'Clear filters', onClick: clearFilters }} />
            ) : accessibleLeads.length === 0 && onAddLead ? (
              <EmptyState icon={Users} tone="brand" title="Add a lead to start following up" description="Follow-ups are reminders attached to a lead, so start by adding one." action={{ label: 'Add a lead', onClick: onAddLead, icon: Plus }} />
            ) : (
              <EmptyState
                compact
                icon={tab === 'overdue' ? CalendarCheck : Clock}
                tone="green"
                title={tab === 'overdue' ? 'Nothing overdue' : tab === 'today' ? "You're clear for today" : tab === 'upcoming' ? 'No upcoming follow-ups' : 'No completed follow-ups yet'}
                description={tab === 'overdue' ? 'Every follow-up is on schedule. Nice work.' : tab === 'done' ? 'Follow-ups you complete will be kept here.' : 'Schedule a reminder so no lead goes quiet.'}
                action={tab === 'overdue' || tab === 'done' ? undefined : { label: 'Add follow-up', onClick: onScheduleFollowUp, icon: Plus }}
              />
            )
          ) : tab === 'today' ? (
            <ul className="divide-y divide-line">{list.map(renderRow)}</ul>
          ) : tab === 'done' ? (
            <ul className="divide-y divide-line">{list.map(renderRow)}</ul>
          ) : (
            grouped(list).map((g) => (
              <section key={g.date} aria-label={dayLabel(g.date, today)}>
                <h2 className="px-4 sm:px-5 py-2 text-xs font-semibold text-slate-600 bg-slate-50 border-b border-line">
                  {dayLabel(g.date, today)} <span className="font-normal text-slate-500">· {g.items.length}</span>
                </h2>
                <ul className="divide-y divide-line border-b border-line last:border-b-0">{g.items.map(renderRow)}</ul>
              </section>
            ))
          )}
        </div>
      </div>

      {toast && (
        <div role="status" className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-ink text-white text-sm px-4 py-2.5 rounded-xl shadow-lg animate-in fade-in slide-in-from-bottom-3 max-w-[90vw]">
          {toast}
        </div>
      )}

      {doneFor && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setDoneFor(null); }}>
          <div className="modal max-w-md" role="dialog" aria-modal="true" aria-labelledby="fu-done-title">
            <div className="modal-header">
              <div>
                <h3 id="fu-done-title" className="text-base font-semibold text-ink">How did it go?</h3>
                <p className="text-sm text-slate-600">{doneFor.action} · {doneFor.leadCompany}</p>
              </div>
              <button type="button" onClick={() => setDoneFor(null)} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" aria-hidden="true" /></button>
            </div>
            <form onSubmit={finish}>
              <div className="modal-body">
                <label htmlFor="fu-outcome" className="label">What was the result?</label>
                <textarea id="fu-outcome" rows={3} required autoFocus value={outcome} onChange={(e) => setOutcome(e.target.value)} placeholder="Client confirmed interest, wants revised pricing by Thursday…" className="textarea" />
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setDoneFor(null)} className="btn btn-secondary btn-md">Cancel</button>
                <button type="submit" className="btn btn-primary btn-md">Save &amp; mark done</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
