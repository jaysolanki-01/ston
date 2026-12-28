import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarCheck,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  MapPin,
  MoreHorizontal,
  Phone,
  Plus,
  Search,
  SearchX,
  Users,
  Video,
  Building2,
  X,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { Meeting } from '../../types';
import { DualTimeDisplay } from '../common/DualTimeDisplay';
import { EmptyState } from '../common/EmptyState';
import { createGoogleCalendarUrl, downloadIcsFile } from '../../utils/googleCalendar';
import { daysAgo, formatTime12, localDateStr } from '../../utils/dates';
import { usePersistentState } from '../../utils/usePersistentState';

interface MeetingsViewProps {
  onScheduleMeeting: () => void;
  onAddLead?: () => void;
  onSelectLead: (leadId: string) => void;
}

type Tab = 'today' | 'upcoming' | 'debrief' | 'done';

const startOf = (m: Meeting) => {
  const [y, mo, d] = m.date.split('-').map(Number);
  const [h, mi] = (m.time || '0:0').split(':').map(Number);
  return new Date(y, (mo || 1) - 1, d || 1, h || 0, mi || 0);
};
const endOf = (m: Meeting) => new Date(startOf(m).getTime() + (m.durationMinutes || 30) * 60000);
const isOpen = (m: Meeting) => m.status === 'Scheduled' || m.status === 'Rescheduled';

const dayLabel = (date: string, today: string) => {
  const diff = -daysAgo(date, today);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
};

const TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  'Google Meet': Video,
  'Phone Call': Phone,
  Office: Building2,
  'Client Location': MapPin,
};

const calendarEvent = (m: Meeting) => ({
  title: m.title,
  startDate: m.date,
  startTime: m.time,
  durationMinutes: m.durationMinutes || 45,
  location: m.googleMeetUrl || m.location || m.meetingType,
  description: `Client: ${m.leadCompany}\nHost: ${m.userName || 'Sales Rep'}${m.googleMeetUrl ? `\nGoogle Meet: ${m.googleMeetUrl}` : ''}`,
  attendees: m.attendees || (m.leadEmail ? [m.leadEmail] : []),
});

/** Small "more actions" menu for one meeting. */
const RowMenu: React.FC<{ meeting: Meeting; onCancel: () => void }> = ({ meeting, onCancel }) => {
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
  const item = 'w-full flex items-center gap-2 px-3 py-2 text-sm text-left cursor-pointer hover:bg-slate-50 focus-visible:outline-none focus-visible:bg-slate-50';
  return (
    <div ref={ref} className="relative">
      <button
        ref={btn}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${meeting.title}`}
        className="btn btn-ghost btn-sm !px-2"
      >
        <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full mt-1 w-56 bg-white rounded-xl border border-line shadow-[0_12px_40px_rgba(11,23,48,0.16)] z-30 overflow-hidden animate-in fade-in zoom-in-95 duration-150 origin-top-right">
          <a role="menuitem" href={createGoogleCalendarUrl(calendarEvent(meeting))} target="_blank" rel="noopener noreferrer" className={`${item} text-slate-700`} onClick={() => setOpen(false)}>
            <CalendarDays className="w-4 h-4" aria-hidden="true" /> Add to Google Calendar
          </a>
          <button
            role="menuitem"
            type="button"
            className={`${item} text-slate-700`}
            onClick={() => {
              downloadIcsFile(calendarEvent(meeting), `meeting-${meeting.leadCompany.toLowerCase().replace(/[^a-z0-9]/g, '-')}`);
              setOpen(false);
            }}
          >
            <CalendarClock className="w-4 h-4" aria-hidden="true" /> Download .ics file
          </button>
          <button role="menuitem" type="button" className={`${item} text-red-600 border-t border-line hover:!bg-red-50`} onClick={() => { setOpen(false); onCancel(); }}>
            <X className="w-4 h-4" aria-hidden="true" /> Cancel meeting
          </button>
        </div>
      )}
    </div>
  );
};

export const MeetingsView: React.FC<MeetingsViewProps> = ({ onScheduleMeeting, onAddLead, onSelectLead }) => {
  const { accessibleMeetings, updateMeetingDebrief, cancelMeeting, accessibleLeads } = useCRMData();
  const { isAdmin } = useAuth();

  const [tab, setTab] = usePersistentState<Tab>('meetings.tab', 'today');
  const [query, setQuery] = usePersistentState('meetings.q', '');
  const [rep, setRep] = usePersistentState('meetings.rep', 'ALL');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  // Debrief + cancel dialogs
  const [debriefFor, setDebriefFor] = useState<Meeting | null>(null);
  const [cancelFor, setCancelFor] = useState<Meeting | null>(null);
  const [summary, setSummary] = useState('');
  const [clientInterest, setClientInterest] = useState<'Low' | 'Medium' | 'High' | 'Very High'>('High');
  const [nextStep, setNextStep] = useState('');
  const [objections, setObjections] = useState('');

  const today = localDateStr(new Date(now));
  const weekEnd = localDateStr(new Date(now + 7 * 864e5));
  const monthPrefix = today.slice(0, 7);

  const reps = useMemo(() => Array.from(new Set(accessibleMeetings.map((m) => m.userName).filter(Boolean))).sort(), [accessibleMeetings]);

  const matches = (m: Meeting) => {
    if (rep !== 'ALL' && m.userName !== rep) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return [m.title, m.leadCompany, m.leadName, m.userName, m.meetingType].some((v) => (v || '').toLowerCase().includes(q));
  };
  const scoped = accessibleMeetings.filter(matches);

  const byTime = (a: Meeting, b: Meeting) => startOf(a).getTime() - startOf(b).getTime();
  const buckets: Record<Tab, Meeting[]> = {
    today: scoped.filter((m) => m.date === today && m.status !== 'Cancelled').sort(byTime),
    upcoming: scoped.filter((m) => m.date > today && isOpen(m)).sort(byTime),
    debrief: scoped.filter((m) => m.date < today && isOpen(m)).sort((a, b) => byTime(b, a)),
    done: scoped.filter((m) => !isOpen(m) && m.date !== today).sort((a, b) => byTime(b, a)),
  };
  const list = buckets[tab];

  // Summary numbers use every meeting you can see (not the search box)
  const all = accessibleMeetings;
  const todayOpen = all.filter((m) => m.date === today && isOpen(m));
  const nextToday = [...todayOpen].filter((m) => endOf(m).getTime() > now).sort(byTime)[0];
  const next7 = all.filter((m) => m.date > today && m.date <= weekEnd && isOpen(m)).length;
  const needDebrief = all.filter((m) => m.date < today && isOpen(m)).length;
  const doneThisMonth = all.filter((m) => m.status === 'Completed' && m.date.startsWith(monthPrefix)).length;

  const openDebrief = (m: Meeting) => {
    setDebriefFor(m);
    setSummary(m.summary || '');
    setClientInterest((m.clientInterest as typeof clientInterest) || 'High');
    setNextStep(m.nextStep || '');
    setObjections(m.objections || '');
  };
  const saveDebrief = (e: React.FormEvent) => {
    e.preventDefault();
    if (!debriefFor) return;
    updateMeetingDebrief(debriefFor.id, { summary, clientInterest, nextStep, objections, status: 'Completed' });
    setDebriefFor(null);
  };

  // Escape closes whichever dialog is open
  useEffect(() => {
    if (!debriefFor && !cancelFor) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') { setDebriefFor(null); setCancelFor(null); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [debriefFor, cancelFor]);

  const filtersOn = query !== '' || rep !== 'ALL';

  /** How this meeting stands right now, for the badge under the time. */
  const phase = (m: Meeting): { label: string; tone: string } | null => {
    if (m.status === 'Cancelled') return { label: 'Cancelled', tone: 'badge-slate' };
    if (m.status === 'Completed') return { label: 'Completed', tone: 'badge-green' };
    const s = startOf(m).getTime();
    const e = endOf(m).getTime();
    if (m.date < today) return { label: `${daysAgo(m.date, today)}d ago · needs notes`, tone: 'badge-amber' };
    if (m.date > today) return null;
    if (now >= e) return { label: 'Ended · add notes', tone: 'badge-amber' };
    if (now >= s) return { label: 'In progress', tone: 'badge-green' };
    const min = Math.round((s - now) / 60000);
    return { label: min < 60 ? `In ${Math.max(min, 1)} min` : `In ${Math.round(min / 60)} h`, tone: min < 60 ? 'badge-blue' : 'badge-slate' };
  };

  const renderRow = (m: Meeting) => {
    const open = isOpen(m);
    const ph = phase(m);
    const Icon = TYPE_ICON[m.meetingType] || Video;
    const live = open && m.date === today && now >= startOf(m).getTime() - 15 * 60000 && now < endOf(m).getTime();
    return (
      <li key={m.id} className="flex flex-col sm:flex-row gap-x-5 gap-y-2 px-4 sm:px-5 py-4">
        {/* Time */}
        <div className="sm:w-24 shrink-0 flex sm:block items-baseline gap-2">
          <div className="text-base font-semibold text-ink tabular-nums">{formatTime12(m.time)}</div>
          <div className="text-xs text-slate-600">{m.durationMinutes} min</div>
        </div>

        {/* Details */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <button type="button" onClick={() => onSelectLead(m.leadId)} className={`text-sm font-semibold text-left hover:text-brand cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-sm ${m.status === 'Cancelled' ? 'text-slate-500 line-through' : 'text-ink'}`}>
              {m.title}
            </button>
            {ph && <span className={`badge ${ph.tone}`}>{ph.label}</span>}
          </div>
          <div className="text-sm text-slate-600 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <span className="inline-flex items-center gap-1"><Building2 className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />{m.leadCompany} · {m.leadName}</span>
            <span className="inline-flex items-center gap-1"><Icon className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />{m.meetingType}{m.location && m.meetingType !== 'Google Meet' ? ` · ${m.location}` : ''}</span>
            {(isAdmin || tab === 'done') && m.userName && <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />{m.userName}</span>}
          </div>
          {m.clientTimezone && m.clientTimezone !== 'Asia/Kolkata' && (
            <DualTimeDisplay clientTimezone={m.clientTimezone} compact className="text-slate-600" />
          )}
          {m.summary && (
            <div className="mt-1 rounded-lg bg-slate-50 border border-line px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-slate-700">
                <span>Notes</span>
                {m.clientInterest && <span className="text-emerald-700">{m.clientInterest} interest</span>}
              </div>
              <p className="text-slate-700 mt-0.5">{m.summary}</p>
              {m.nextStep && <p className="text-slate-600 mt-1"><span className="font-semibold">Next:</span> {m.nextStep}</p>}
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:self-start shrink-0 flex-wrap">
          {open && m.googleMeetUrl && (
            <a href={m.googleMeetUrl} target="_blank" rel="noopener noreferrer" className={`btn btn-sm ${live ? 'btn-primary' : 'btn-secondary'}`}>
              <Video className="w-3.5 h-3.5" aria-hidden="true" /> Join<span className="sr-only"> {m.title}</span> <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
          {open ? (
            <>
              <button type="button" onClick={() => openDebrief(m)} className="btn btn-secondary btn-sm">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" /> Add notes<span className="sr-only"> for {m.title}</span>
              </button>
              <RowMenu meeting={m} onCancel={() => setCancelFor(m)} />
            </>
          ) : m.status === 'Completed' ? (
            <button type="button" onClick={() => openDebrief(m)} className="btn btn-ghost btn-sm">Edit notes<span className="sr-only"> for {m.title}</span></button>
          ) : null}
        </div>
      </li>
    );
  };

  /** Group a list under day headings (not needed for Today, which is one day). */
  const grouped = (items: Meeting[]) => {
    const groups: { date: string; items: Meeting[] }[] = [];
    items.forEach((m) => {
      const g = groups[groups.length - 1];
      if (g && g.date === m.date) g.items.push(m);
      else groups.push({ date: m.date, items: [m] });
    });
    return groups;
  };

  const tabs: { id: Tab; label: string; count: number; alert?: boolean }[] = [
    { id: 'today', label: 'Today', count: buckets.today.length },
    { id: 'upcoming', label: 'Upcoming', count: buckets.upcoming.length },
    { id: 'debrief', label: 'Needs notes', count: buckets.debrief.length, alert: buckets.debrief.length > 0 },
    { id: 'done', label: 'Completed', count: buckets.done.length },
  ];

  const stat = (id: Tab | null, label: string, value: React.ReactNode, sub: string, hot = false) => {
    const body = (
      <>
        <div className="text-sm font-medium text-slate-600">{label}</div>
        <div className={`text-2xl font-bold tabular-nums ${hot ? 'text-amber-700' : 'text-ink'}`}>{value}</div>
        <div className="text-xs text-slate-600 truncate">{sub}</div>
      </>
    );
    return id ? (
      <button type="button" onClick={() => setTab(id)} className={`card lift text-left px-4 py-3 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${hot ? 'border-amber-200' : ''}`}>{body}</button>
    ) : (
      <div className="card px-4 py-3">{body}</div>
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Meetings &amp; Demos</h1>
          <p className="page-description">Calls and demos you have booked, and the notes from each one.</p>
        </div>
        <button type="button" onClick={onScheduleMeeting} className="btn btn-primary btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4" aria-hidden="true" />
          Schedule meeting
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stat('today', 'Today', todayOpen.length, nextToday ? `Next at ${formatTime12(nextToday.time)}` : todayOpen.length ? 'All done for today' : 'Nothing booked')}
        {stat('upcoming', 'Next 7 days', next7, next7 === 1 ? '1 meeting' : `${next7} meetings`)}
        {stat('debrief', 'Needs notes', needDebrief, needDebrief ? 'Add what was discussed' : 'All caught up', needDebrief > 0)}
        {stat('done', 'Completed this month', doneThisMonth, 'With notes saved')}
      </div>

      <div className="card overflow-hidden">
        {/* Tabs + filters */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2 border-b border-line px-2 lg:pr-3">
          <div role="tablist" aria-label="Meeting lists" className="flex overflow-x-auto relative">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                id={`mt-${t.id}`}
                aria-selected={tab === t.id}
                aria-controls="mt-panel"
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-1.5 px-3.5 py-3 text-sm font-medium border-b-2 -mb-px whitespace-nowrap cursor-pointer transition-colors focus-visible:outline-none focus-visible:bg-slate-50 ${
                  tab === t.id ? 'border-brand text-brand font-semibold' : 'border-transparent text-slate-600 hover:text-ink'
                }`}
              >
                {t.label}
                <span className={`min-w-5 h-5 px-1.5 rounded-full text-xs font-semibold tabular-nums flex items-center justify-center ${t.alert && tab !== t.id ? 'bg-amber-100 text-amber-800' : tab === t.id ? 'bg-brand-light text-brand' : 'bg-slate-100 text-slate-700'}`}>
                  {t.count}
                </span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 pb-2 lg:pb-0 px-1.5 lg:px-0">
            <div className="relative flex-1 lg:w-56">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
              <label htmlFor="meet-q" className="sr-only">Search meetings</label>
              <input id="meet-q" type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search meetings" className="input pl-9" />
            </div>
            {isAdmin && reps.length > 1 && (
              <>
                <label htmlFor="meet-rep" className="sr-only">Filter by rep</label>
                <select id="meet-rep" value={rep} onChange={(e) => setRep(e.target.value)} className="select !w-auto">
                  <option value="ALL">Everyone</option>
                  {reps.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </>
            )}
            {filtersOn && (
              <button type="button" onClick={() => { setQuery(''); setRep('ALL'); }} className="text-xs font-semibold text-slate-600 hover:text-red-600 cursor-pointer inline-flex items-center gap-1 whitespace-nowrap">
                <X className="w-3.5 h-3.5" aria-hidden="true" /> Clear
              </button>
            )}
          </div>
        </div>

        <div id="mt-panel" role="tabpanel" aria-labelledby={`mt-${tab}`}>
          {list.length === 0 ? (
            filtersOn && accessibleMeetings.length > 0 ? (
              <EmptyState compact icon={SearchX} tone="amber" title="No meetings match" description="Try a different search, or clear the filters." action={{ label: 'Clear filters', onClick: () => { setQuery(''); setRep('ALL'); } }} />
            ) : accessibleLeads.length === 0 && onAddLead ? (
              <EmptyState icon={Users} tone="brand" title="Add a lead before booking a meeting" description="Meetings and demos are linked to a lead, so start by adding one." action={{ label: 'Add a lead', onClick: onAddLead, icon: Plus }} />
            ) : tab === 'debrief' ? (
              <EmptyState compact icon={CalendarCheck} tone="green" title="You're all caught up" description="Every past meeting has notes. New ones appear here after they happen." />
            ) : (
              <EmptyState
                compact
                icon={CalendarDays}
                tone={tab === 'done' ? 'slate' : 'green'}
                title={tab === 'today' ? 'No meetings today' : tab === 'upcoming' ? 'Nothing coming up' : 'No completed meetings yet'}
                description={tab === 'done' ? 'Meetings you finish, with their notes, will be listed here.' : 'Book a demo or a call to keep deals moving.'}
                action={tab === 'done' ? undefined : { label: 'Schedule meeting', onClick: onScheduleMeeting, icon: Plus }}
              />
            )
          ) : tab === 'today' ? (
            <ul className="divide-y divide-line">{list.map(renderRow)}</ul>
          ) : (
            <div>
              {grouped(list).map((g) => (
                <section key={g.date} aria-label={dayLabel(g.date, today)}>
                  <h2 className="px-4 sm:px-5 py-2 text-xs font-semibold text-slate-600 bg-slate-50 border-b border-line">
                    {dayLabel(g.date, today)} <span className="font-normal text-slate-500">· {g.items.length}</span>
                  </h2>
                  <ul className="divide-y divide-line border-b border-line last:border-b-0">{g.items.map(renderRow)}</ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Notes dialog */}
      {debriefFor && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setDebriefFor(null); }}>
          <div className="modal max-w-lg" role="dialog" aria-modal="true" aria-labelledby="debrief-title">
            <div className="modal-header">
              <div>
                <h3 id="debrief-title" className="text-base font-semibold text-ink">Meeting notes</h3>
                <p className="text-sm text-slate-600">{debriefFor.title} · {debriefFor.leadCompany}</p>
              </div>
              <button type="button" onClick={() => setDebriefFor(null)} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" aria-hidden="true" /></button>
            </div>
            <form id="debrief-form" onSubmit={saveDebrief} className="modal-body space-y-4 overflow-y-auto">
              <fieldset>
                <legend className="label">How interested was the client?</legend>
                <div className="grid grid-cols-4 gap-2" role="radiogroup">
                  {(['Low', 'Medium', 'High', 'Very High'] as const).map((lvl) => (
                    <button key={lvl} type="button" role="radio" aria-checked={clientInterest === lvl} onClick={() => setClientInterest(lvl)}
                      className={`py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${clientInterest === lvl ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                      {lvl}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div>
                <label htmlFor="d-sum" className="label">What was discussed?</label>
                <textarea id="d-sum" rows={3} required value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="What you pitched, how they responded, budget feedback…" className="textarea" />
              </div>
              <div>
                <label htmlFor="d-obj" className="label">Objections <span className="text-slate-500 font-normal">(optional)</span></label>
                <input id="d-obj" type="text" value={objections} onChange={(e) => setObjections(e.target.value)} placeholder="e.g. price is too high, timeline" className="input" />
              </div>
              <div>
                <label htmlFor="d-next" className="label">What happens next?</label>
                <input id="d-next" type="text" required value={nextStep} onChange={(e) => setNextStep(e.target.value)} placeholder="e.g. send the revised quote by Friday 2 PM" className="input" />
              </div>
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => setDebriefFor(null)} className="btn btn-secondary btn-md">Cancel</button>
              <button type="submit" form="debrief-form" className="btn btn-primary btn-md">Save &amp; mark completed</button>
            </div>
          </div>
        </div>
      )}

      {/* Cancel confirmation */}
      {cancelFor && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setCancelFor(null); }}>
          <div className="modal max-w-sm" role="alertdialog" aria-modal="true" aria-labelledby="cancel-title" aria-describedby="cancel-desc">
            <div className="p-6">
              <span className="w-10 h-10 rounded-full bg-red-50 text-red-600 flex items-center justify-center mb-3" aria-hidden="true"><AlertCircle className="w-5 h-5" /></span>
              <h3 id="cancel-title" className="text-base font-semibold text-ink">Cancel this meeting?</h3>
              <p id="cancel-desc" className="text-sm text-slate-600 mt-1">
                &ldquo;{cancelFor.title}&rdquo; with {cancelFor.leadCompany} on {dayLabel(cancelFor.date, today)} at {formatTime12(cancelFor.time)} will be marked cancelled. This does not notify the client.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setCancelFor(null)} className="btn btn-secondary btn-md" data-autofocus>Keep meeting</button>
              <button type="button" onClick={() => { cancelMeeting(cancelFor.id); setCancelFor(null); }} className="btn btn-md bg-red-600 text-white hover:bg-red-700">Cancel meeting</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
