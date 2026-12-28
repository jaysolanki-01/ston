import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, CalendarPlus, ExternalLink, MapPin, Phone, Search, Video, X } from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead, MeetingType } from '../../types';
import { POPULAR_TIMEZONES } from '../../utils/timezone';
import { createGoogleCalendarUrl } from '../../utils/googleCalendar';
import { localDateStr } from '../../utils/dates';

interface ScheduleMeetingModalProps {
  /** Fixed lead (opened from a lead's own page). Omit to let the user pick one. */
  lead?: Lead;
  /** Leads to choose from when no fixed lead is given. */
  leads?: Lead[];
  isOpen: boolean;
  onClose: () => void;
  onMeetingScheduled?: () => void;
}

const TYPES: { id: MeetingType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'Google Meet', label: 'Video call', icon: Video },
  { id: 'Phone Call', label: 'Phone call', icon: Phone },
  { id: 'Office', label: 'In office', icon: Building2 },
  { id: 'Client Location', label: 'On-site', icon: MapPin },
];
const DURATIONS = [15, 30, 45, 60, 90];

const defaultTitle = (l?: Lead) => (l ? `Discovery call — ${l.company}` : '');

/** The rep's start time is in IST (the app's home timezone); show the same moment in the client's timezone. */
const inZone = (date: string, time: string, tz: string) => {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  if (!y || Number.isNaN(h)) return null;
  const at = new Date(Date.UTC(y, mo - 1, d, h, mi) - 330 * 60000);
  try {
    const text = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true, weekday: 'short' }).format(at);
    const hour24 = Number(new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', hour12: false }).format(at)) % 24;
    return { text, working: hour24 >= 9 && hour24 < 19 };
  } catch {
    return null;
  }
};

export const ScheduleMeetingModal: React.FC<ScheduleMeetingModalProps> = ({ lead: fixedLead, leads = [], isOpen, onClose, onMeetingScheduled }) => {
  const { addMeeting } = useCRMData();

  const [leadId, setLeadId] = useState(fixedLead?.id || '');
  const [leadQuery, setLeadQuery] = useState('');
  const lead = fixedLead || leads.find((l) => l.id === leadId);

  const [title, setTitle] = useState(defaultTitle(fixedLead));
  const [titleEdited, setTitleEdited] = useState(false);
  const [date, setDate] = useState(localDateStr());
  const [time, setTime] = useState('14:30');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [clientTimezone, setClientTimezone] = useState(fixedLead?.timezone || 'Asia/Kolkata');
  const [meetingType, setMeetingType] = useState<MeetingType>('Google Meet');
  const [meetUrl, setMeetUrl] = useState('');
  const [location, setLocation] = useState(fixedLead?.fullAddress || '');
  const [attendeeEmail, setAttendeeEmail] = useState(fixedLead?.email || '');
  const [notes, setNotes] = useState('');
  const [openCalendar, setOpenCalendar] = useState(false);
  const firstField = useRef<HTMLInputElement>(null);

  useEffect(() => { if (isOpen) firstField.current?.focus(); }, [isOpen]);
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  const pickLead = (id: string) => {
    setLeadId(id);
    const l = leads.find((x) => x.id === id);
    if (!l) return;
    if (!titleEdited) setTitle(defaultTitle(l));
    setClientTimezone(l.timezone || 'Asia/Kolkata');
    setAttendeeEmail(l.email || '');
    setLocation(l.fullAddress || '');
  };

  const filtered = useMemo(() => {
    const q = leadQuery.trim().toLowerCase();
    const list = [...leads].sort((a, b) => a.company.localeCompare(b.company));
    return q ? list.filter((l) => `${l.company} ${l.name}`.toLowerCase().includes(q)) : list;
  }, [leads, leadQuery]);

  const today = localDateStr();
  const startsAt = new Date(`${date}T${time || '00:00'}:00+05:30`).getTime();
  const inPast = !!date && !!time && startsAt < Date.now() - 60000;
  const clientTime = inZone(date, time, clientTimezone);
  const tzLabel = POPULAR_TIMEZONES.find((t) => t.value === clientTimezone)?.label || clientTimezone;
  const needsPlace = meetingType === 'Office' || meetingType === 'Client Location';
  const canSubmit = !!lead && !!title.trim() && !!date && !!time && !inPast;

  if (!isOpen) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !lead) return;
    const attendees = [attendeeEmail.trim()].filter(Boolean);
    const link = meetingType === 'Google Meet' && meetUrl.trim() ? (/^https?:\/\//i.test(meetUrl.trim()) ? meetUrl.trim() : `https://${meetUrl.trim()}`) : undefined;
    addMeeting({
      leadId: lead.id,
      leadName: lead.name,
      leadCompany: lead.company,
      leadEmail: lead.email,
      title: title.trim(),
      date,
      time,
      durationMinutes,
      clientTimezone,
      meetingType,
      location: needsPlace ? location.trim() || undefined : undefined,
      googleMeetUrl: link,
      status: 'Scheduled',
      notes,
      attendees,
    });
    if (openCalendar) {
      window.open(
        createGoogleCalendarUrl({
          title: title.trim(),
          startDate: date,
          startTime: time,
          durationMinutes,
          location: link || location || meetingType,
          description: `Client: ${lead.company} (${lead.name})${notes ? `\nAgenda: ${notes}` : ''}${link ? `\nMeet: ${link}` : ''}`,
          attendees,
        }),
        '_blank',
        'noopener,noreferrer'
      );
    }
    onClose();
    onMeetingScheduled?.();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal max-w-xl" role="dialog" aria-modal="true" aria-labelledby="sm-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0" aria-hidden="true"><CalendarPlus className="w-5 h-5" /></span>
            <div className="min-w-0">
              <h2 id="sm-title" className="text-base font-semibold text-ink">Schedule a meeting</h2>
              <p className="text-sm text-slate-600 truncate">{lead ? `With ${lead.name} · ${lead.company}` : 'Pick a lead, then choose a time'}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4" aria-hidden="true" /></button>
        </div>

        <form id="sm-form" onSubmit={submit} className="modal-body space-y-5">
          {!fixedLead && (
            <div>
              <label htmlFor="sm-lead-q" className="label">Lead</label>
              <div className="relative mb-2">
                <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
                <input id="sm-lead-q" ref={firstField} type="search" value={leadQuery} onChange={(e) => setLeadQuery(e.target.value)} placeholder="Search by company or contact" className="input pl-9" />
              </div>
              <label htmlFor="sm-lead" className="sr-only">Choose a lead</label>
              <select id="sm-lead" required value={leadId} onChange={(e) => pickLead(e.target.value)} className="select">
                <option value="">{filtered.length ? 'Choose a lead…' : 'No leads match'}</option>
                {filtered.map((l) => <option key={l.id} value={l.id}>{l.company} — {l.name}</option>)}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="sm-title-in" className="label">Title</label>
            <input id="sm-title-in" ref={fixedLead ? firstField : undefined} type="text" required value={title} onChange={(e) => { setTitle(e.target.value); setTitleEdited(true); }} placeholder="e.g. Product demo" className="input" />
          </div>

          <fieldset>
            <legend className="label">How will you meet?</legend>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="radiogroup">
              {TYPES.map((t) => (
                <button key={t.id} type="button" role="radio" aria-checked={meetingType === t.id} onClick={() => setMeetingType(t.id)}
                  className={`flex items-center justify-center gap-1.5 py-2 text-sm font-medium rounded-lg border cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${meetingType === t.id ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                  <t.icon className="w-4 h-4" aria-hidden="true" />{t.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="sm-date" className="label">Date</label>
              <input id="sm-date" type="date" required min={today} value={date} onChange={(e) => setDate(e.target.value)} className="input tabular-nums" />
            </div>
            <div>
              <label htmlFor="sm-time" className="label">Start time <span className="text-slate-500 font-normal">(IST)</span></label>
              <input id="sm-time" type="time" required value={time} onChange={(e) => setTime(e.target.value)} className="input tabular-nums" />
            </div>
          </div>
          {inPast && <p role="alert" className="text-sm text-red-600 -mt-3">That time has already passed. Pick a later time.</p>}

          <fieldset>
            <legend className="label">Length</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup">
              {DURATIONS.map((d) => (
                <button key={d} type="button" role="radio" aria-checked={durationMinutes === d} onClick={() => setDurationMinutes(d)}
                  className={`px-3.5 py-1.5 text-sm font-medium rounded-full border cursor-pointer tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${durationMinutes === d ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'}`}>
                  {d} min
                </button>
              ))}
            </div>
          </fieldset>

          <div className="rounded-xl border border-line bg-slate-50 p-3.5 space-y-2.5">
            <div>
              <label htmlFor="sm-tz" className="label">Client&rsquo;s timezone</label>
              <select id="sm-tz" value={clientTimezone} onChange={(e) => setClientTimezone(e.target.value)} className="select">
                {!POPULAR_TIMEZONES.some((t) => t.value === clientTimezone) && <option value={clientTimezone}>{clientTimezone}</option>}
                {POPULAR_TIMEZONES.map((tz) => <option key={tz.value} value={tz.value}>{tz.label}</option>)}
              </select>
            </div>
            {clientTime && (
              <p className="text-sm text-slate-700" aria-live="polite">
                For the client that is <span className="font-semibold text-ink tabular-nums">{clientTime.text}</span> <span className="text-slate-600">({tzLabel})</span>.
                {!clientTime.working && <span className="block text-amber-700 font-medium mt-0.5">That&rsquo;s outside normal working hours there.</span>}
              </p>
            )}
          </div>

          {meetingType === 'Google Meet' && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sm-link" className="label !mb-0">Video link <span className="text-slate-500 font-normal">(optional)</span></label>
                <a href="https://meet.google.com/new" target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-brand hover:underline inline-flex items-center gap-1">
                  Create a Google Meet <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
              <input id="sm-link" type="text" inputMode="url" value={meetUrl} onChange={(e) => setMeetUrl(e.target.value)} placeholder="Paste the link here, e.g. meet.google.com/abc-defg-hij" className="input mt-1.5" />
            </div>
          )}
          {needsPlace && (
            <div>
              <label htmlFor="sm-loc" className="label">{meetingType === 'Office' ? 'Room or office' : 'Client address'} <span className="text-slate-500 font-normal">(optional)</span></label>
              <input id="sm-loc" type="text" value={location} onChange={(e) => setLocation(e.target.value)} className="input" />
            </div>
          )}

          <div>
            <label htmlFor="sm-email" className="label">Client email <span className="text-slate-500 font-normal">(for the calendar invite)</span></label>
            <input id="sm-email" type="email" value={attendeeEmail} onChange={(e) => setAttendeeEmail(e.target.value)} placeholder="client@company.com" className="input" />
          </div>

          <div>
            <label htmlFor="sm-notes" className="label">Agenda <span className="text-slate-500 font-normal">(optional)</span></label>
            <textarea id="sm-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Topics to cover, terms to clarify, slides to share…" className="textarea" />
          </div>

          <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={openCalendar} onChange={(e) => setOpenCalendar(e.target.checked)} className="mt-0.5 w-4 h-4 rounded border-slate-300 accent-brand" />
            <span>Also open this in Google Calendar after booking<span className="block text-xs text-slate-600">Opens a new tab with the event ready to save.</span></span>
          </label>
        </form>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-secondary btn-md">Cancel</button>
          <button type="submit" form="sm-form" disabled={!canSubmit} className="btn btn-primary btn-md disabled:opacity-50 disabled:cursor-not-allowed">Schedule meeting</button>
        </div>
      </div>
    </div>
  );
};
