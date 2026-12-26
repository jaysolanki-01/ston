import { localDateStr } from '../../utils/dates';
import { EmptyState } from '../common/EmptyState';
import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Video,
  CheckCircle2,
  XCircle,
  ExternalLink,
  MessageSquare,
  Plus,
  Users,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { Meeting } from '../../types';
import { formatDate, getCurrentTimeInZone } from '../../utils/timezone';
import { DualTimeDisplay } from '../common/DualTimeDisplay';
import { createGoogleCalendarUrl, downloadIcsFile } from '../../utils/googleCalendar';

interface MeetingsViewProps {
  onScheduleMeeting: () => void;
  onAddLead?: () => void;
  onSelectLead: (leadId: string) => void;
}

export const MeetingsView: React.FC<MeetingsViewProps> = ({
  onScheduleMeeting,
  onAddLead,
  onSelectLead,
}) => {
  const { accessibleMeetings, updateMeetingDebrief, accessibleLeads } = useCRMData();
  const { isAdmin } = useAuth();

  const [activeTab, setActiveTab] = useState<'today' | 'upcoming' | 'past'>('today');

  // Debrief state
  const [selectedMeetingForDebrief, setSelectedMeetingForDebrief] = useState<Meeting | null>(null);
  const [summary, setSummary] = useState('');
  const [clientInterest, setClientInterest] = useState<'Low' | 'Medium' | 'High' | 'Very High'>('High');
  const [nextStep, setNextStep] = useState('');
  const [objections, setObjections] = useState('');

  const todayStr = localDateStr();

  const todayMeetings = accessibleMeetings.filter((m) => m.date === todayStr);
  const upcomingMeetings = accessibleMeetings.filter((m) => m.date > todayStr);
  const pastMeetings = accessibleMeetings.filter((m) => m.date < todayStr || m.status === 'Completed');

  const currentList =
    activeTab === 'today'
      ? todayMeetings
      : activeTab === 'upcoming'
      ? upcomingMeetings
      : pastMeetings;

  const handleOpenDebrief = (meeting: Meeting) => {
    setSelectedMeetingForDebrief(meeting);
    setSummary(meeting.summary || '');
    setClientInterest((meeting.clientInterest as 'Low' | 'Medium' | 'High' | 'Very High') || 'High');
    setNextStep(meeting.nextStep || '');
    setObjections(meeting.objections || '');
  };

  const handleSaveDebrief = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMeetingForDebrief) return;

    updateMeetingDebrief(selectedMeetingForDebrief.id, {
      summary,
      clientInterest,
      nextStep,
      objections,
      status: 'Completed',
    });

    setSelectedMeetingForDebrief(null);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="page-title">Meetings</h2>
          <p className="page-description">Google Calendar & Meet integrated scheduling with dual-timezone support.</p>
        </div>
        <button onClick={onScheduleMeeting} className="btn btn-primary btn-md self-start sm:self-auto">
          <Plus className="w-4 h-4 text-brand" />
          Schedule Meeting
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 bg-white rounded-t-xl overflow-x-auto">
        {([
          { id: 'today', label: `Today (${todayMeetings.length})` },
          { id: 'upcoming', label: `Upcoming (${upcomingMeetings.length})` },
          { id: 'past', label: `Completed (${pastMeetings.length})` },
        ] as const).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === tab.id
                ? 'border-brand text-brand'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Meeting Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {currentList.length === 0 ? (
          <div className="md:col-span-2 card">
            {accessibleLeads.length === 0 && onAddLead ? (
              <EmptyState
                icon={Users}
                tone="brand"
                title="Add a lead before booking a meeting"
                description="Meetings and demos are linked to a lead, so start by adding one."
                action={{ label: 'Add a lead', onClick: onAddLead, icon: Plus }}
              />
            ) : (
              <EmptyState
                icon={Calendar}
                tone={activeTab === 'past' ? 'slate' : 'green'}
                title={activeTab === 'today' ? 'No meetings today' : activeTab === 'upcoming' ? 'Nothing coming up' : 'No completed meetings yet'}
                description={activeTab === 'past' ? 'Completed meetings and their debriefs will be listed here.' : 'Book a demo or call to keep deals moving.'}
                action={activeTab === 'past' ? undefined : { label: 'Schedule meeting', onClick: onScheduleMeeting, icon: Plus }}
              />
            )}
          </div>
        ) : (
          currentList.map((m) => (
            <div key={m.id} className="card-hover p-5 space-y-3 flex flex-col justify-between">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className={`badge ${m.status === 'Completed' ? 'badge-green' : 'badge-blue'}`}>
                    {m.meetingType} · {m.status}
                  </span>
                  <DualTimeDisplay clientTimezone={m.clientTimezone} compact />
                </div>

                <h3
                  onClick={() => onSelectLead(m.leadId)}
                  className="text-sm font-semibold text-slate-900 hover:text-brand cursor-pointer transition-colors leading-snug"
                >
                  {m.title}
                </h3>

                <div className="text-xs text-slate-500">
                  Client: <strong className="text-slate-700">{m.leadCompany}</strong> ({m.leadName})
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-lg border border-slate-100">
                  <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                  <span className="tabular-nums">{formatDate(m.date)} · {m.time} · {m.durationMinutes}m</span>
                </div>

                {m.googleMeetUrl && (
                  <div className="flex flex-wrap items-center gap-2">
                    <a href={m.googleMeetUrl} target="_blank" rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm">
                      <Video className="w-3.5 h-3.5 text-emerald-600" />
                      Join Meet
                      <ExternalLink className="w-3 h-3" />
                    </a>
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
                      target="_blank" rel="noopener noreferrer"
                      className="btn btn-secondary btn-sm">
                      <Calendar className="w-3.5 h-3.5" />
                      Add to Calendar
                    </a>
                    <button type="button"
                      onClick={() => downloadIcsFile({
                        title: m.title,
                        startDate: m.date,
                        startTime: m.time,
                        durationMinutes: m.durationMinutes || 45,
                        location: m.googleMeetUrl || m.location || 'Google Meet',
                        description: `Client: ${m.leadCompany}\nHost: ${m.userName || 'Sales Rep'}\nGoogle Meet Room: ${m.googleMeetUrl || 'N/A'}`,
                        attendees: m.attendees || (m.leadEmail ? [m.leadEmail] : []),
                      }, `meeting-${m.leadCompany.toLowerCase().replace(/[^a-z0-9]/g, '-')}`)}
                      className="btn btn-secondary btn-sm">.ICS</button>
                  </div>
                )}

                {m.summary && (
                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-100 text-xs space-y-1">
                    <div className="flex items-center justify-between font-semibold text-slate-700">
                      <span>Outcome</span>
                      <span className="text-emerald-700">{m.clientInterest} Interest</span>
                    </div>
                    <p className="text-slate-600">{m.summary}</p>
                    {m.nextStep && <p className="text-slate-500 pt-0.5"><strong>Next:</strong> {m.nextStep}</p>}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-slate-500">{m.userName}</span>
                {m.status !== 'Completed' ? (
                  <button onClick={() => handleOpenDebrief(m)} className="btn btn-secondary btn-sm">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    Post Debrief
                  </button>
                ) : (
                  <button onClick={() => handleOpenDebrief(m)} className="btn btn-ghost btn-sm">
                    Edit Debrief
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Debrief Modal */}
      {selectedMeetingForDebrief && (
        <div className="modal-backdrop">
          <div className="modal max-w-lg">
            <div className="modal-header">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Post-Meeting Debrief</h3>
                <p className="text-xs text-slate-500">{selectedMeetingForDebrief.title} · {selectedMeetingForDebrief.leadCompany}</p>
              </div>
            </div>
            <form onSubmit={handleSaveDebrief} className="modal-body space-y-4">
              <div>
                <label className="label">Client Interest Level</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Low', 'Medium', 'High', 'Very High'] as const).map((lvl) => (
                    <button key={lvl} type="button" onClick={() => setClientInterest(lvl)}
                      className={`py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                        clientInterest === lvl ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                      }`}>
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="label">Meeting Summary</label>
                <textarea rows={3} required value={summary} onChange={(e) => setSummary(e.target.value)}
                  placeholder="What was pitched? What did the client respond? Budget feedback?"
                  className="textarea" />
              </div>
              <div>
                <label className="label">Client Objections (optional)</label>
                <input type="text" value={objections} onChange={(e) => setObjections(e.target.value)}
                  placeholder="e.g. Price too high, timeline concerns..."
                  className="input" />
              </div>
              <div>
                <label className="label">Next Action Committed</label>
                <input type="text" required value={nextStep} onChange={(e) => setNextStep(e.target.value)}
                  placeholder="e.g. Send revised quotation by Friday 2 PM"
                  className="input" />
              </div>
            </form>
            <div className="modal-footer">
              <button type="button" onClick={() => setSelectedMeetingForDebrief(null)} className="btn btn-secondary btn-md">Cancel</button>
              <button type="button" onClick={handleSaveDebrief} className="btn btn-primary btn-md">Save & Mark Completed</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
