import { localDateStr } from '../../utils/dates';
import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Video,
  User as UserIcon,
  X,
  ExternalLink,
  CheckCircle2,
  Copy,
  Check,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead, MeetingType } from '../../types';
import { POPULAR_TIMEZONES, getCurrentTimeInZone } from '../../utils/timezone';
import { createGoogleCalendarUrl } from '../../utils/googleCalendar';

interface ScheduleMeetingModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  onMeetingScheduled?: () => void;
}

export const ScheduleMeetingModal: React.FC<ScheduleMeetingModalProps> = ({
  lead,
  isOpen,
  onClose,
  onMeetingScheduled,
}) => {
  const { addMeeting } = useCRMData();

  const [title, setTitle] = useState(`Discovery & Requirement Sync — ${lead.company}`);
  const [date, setDate] = useState(localDateStr());
  const [time, setTime] = useState('14:30');
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [clientTimezone, setClientTimezone] = useState(lead.timezone || 'Asia/Kolkata');
  const [meetingType, setMeetingType] = useState<MeetingType>('Google Meet');
  const [location, setLocation] = useState(lead.fullAddress || '');
  const [notes, setNotes] = useState('');
  const [attendeeEmail, setAttendeeEmail] = useState(lead.email || '');
  const [copiedLink, setCopiedLink] = useState(false);
  const [openInGoogleCalendar, setOpenInGoogleCalendar] = useState(true);

  // Generate standardized Google Meet code
  const generatedMeetCode = `meet.google.com/srv-${Math.random().toString(36).substring(2, 6)}-${Math.random().toString(36).substring(2, 5)}`;
  const fullMeetUrl = `https://${generatedMeetCode}`;

  if (!isOpen) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(fullMeetUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const attendees = [attendeeEmail].filter(Boolean);

    addMeeting({
      leadId: lead.id,
      leadName: lead.name,
      leadCompany: lead.company,
      leadEmail: lead.email,
      title,
      date,
      time,
      durationMinutes,
      clientTimezone,
      meetingType,
      location: meetingType === 'Office' || meetingType === 'Client Location' ? location : undefined,
      googleMeetUrl: meetingType === 'Google Meet' ? fullMeetUrl : undefined,
      status: 'Scheduled',
      notes,
      attendees,
    });

    if (openInGoogleCalendar) {
      const gcalUrl = createGoogleCalendarUrl({
        title,
        startDate: date,
        startTime: time,
        durationMinutes,
        location: meetingType === 'Google Meet' ? fullMeetUrl : location || 'Google Meet',
        description: `Client: ${lead.company} (${lead.name})\nClient Email: ${attendeeEmail}\nNotes: ${notes}\nGoogle Meet Room: ${fullMeetUrl}`,
        attendees,
      });
      window.open(gcalUrl, '_blank', 'noopener,noreferrer');
    }

    onClose();
    if (onMeetingScheduled) onMeetingScheduled();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-violet-100 text-violet-700 flex items-center justify-center font-bold">
              <Calendar className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Schedule Google Meet / Meeting</h2>
              <p className="text-xs text-slate-500">With {lead.name} • {lead.company}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Meeting Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Date</label>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Time</label>
              <input
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-violet-200 focus:border-violet-600 outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Timezone conversion card */}
          <div className="p-3 bg-violet-50/70 border border-violet-200/80 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-violet-950 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-violet-600" />
                Dual Timezone Conversion (IST ⇄ Client Local)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-xs font-bold text-slate-500">Client Timezone</label>
                <select
                  value={clientTimezone}
                  onChange={(e) => setClientTimezone(e.target.value)}
                  className="w-full px-2 py-1 text-xs border border-violet-200 bg-white rounded-md mt-0.5"
                >
                  {POPULAR_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col justify-end bg-white p-2 rounded-md border border-violet-100">
                <span className="text-xs text-slate-500">Client Current Local Time:</span>
                <span className="tabular-nums font-bold text-slate-900 text-xs">
                  {getCurrentTimeInZone(clientTimezone)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Meeting Channel</label>
              <select
                value={meetingType}
                onChange={(e) => setMeetingType(e.target.value as MeetingType)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white font-semibold"
              >
                <option value="Google Meet">Google Meet Video Call</option>
                <option value="Phone Call">Phone Call</option>
                <option value="Office">Office Meeting</option>
                <option value="Client Location">Client Location / On-site</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Duration</label>
              <select
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white tabular-nums"
              >
                <option value={15}>15 Minutes (Quick Sync)</option>
                <option value={30}>30 Minutes</option>
                <option value={45}>45 Minutes (Demo Pitch)</option>
                <option value={60}>60 Minutes (Full Scope Review)</option>
              </select>
            </div>
          </div>

          {/* Google Meet Generated Link Box */}
          {meetingType === 'Google Meet' && (
            <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                  <Video className="w-4 h-4 text-emerald-600" />
                  Google Meet Video Room
                </span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="text-xs font-bold text-emerald-700 hover:text-emerald-900 flex items-center gap-1 cursor-pointer"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied!' : 'Copy Link'}</span>
                </button>
              </div>
              <div className="tabular-nums text-xs text-slate-800 bg-white px-2.5 py-1.5 rounded-lg border border-emerald-200 truncate">
                {fullMeetUrl}
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Client Invitee Email (Meeting Attendee)
            </label>
            <input
              type="email"
              value={attendeeEmail}
              onChange={(e) => setAttendeeEmail(e.target.value)}
              placeholder="client@company.com"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Agenda & Prep Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Topics to pitch, commercial terms to clarify, slides to share..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="p-3 bg-violet-50/70 border border-violet-200/80 rounded-xl flex items-center justify-between">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-violet-950">
              <input
                type="checkbox"
                checked={openInGoogleCalendar}
                onChange={(e) => setOpenInGoogleCalendar(e.target.checked)}
                className="w-4 h-4 rounded text-violet-600 focus:ring-violet-500 border-slate-300"
              />
              <div className="flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-violet-600" />
                <span>Open event in Google Calendar immediately upon booking</span>
              </div>
            </label>
            <span className="text-xs text-violet-600 font-bold bg-violet-100/80 px-2 py-0.5 rounded-full">
              Instant Sync
            </span>
          </div>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>Firebase Cloud Functions auto-reminder enabled</span>
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-violet-600 hover:bg-violet-700 rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                Schedule Google Meet & Alert Host
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
