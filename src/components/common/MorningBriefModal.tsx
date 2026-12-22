import { localDateStr } from '../../utils/dates';
import React, { useState } from 'react';
import {
  Mail,
  Send,
  Sparkles,
  Calendar,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  ExternalLink,
  Flame,
  Check,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCRMData } from '../../contexts/CRMDataContext';
import { EmailNotificationService } from '../../services/emailNotificationService';
import { EmailNotificationItem } from '../../types/emailNotifications';

interface MorningBriefModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MorningBriefModal: React.FC<MorningBriefModalProps> = ({ isOpen, onClose }) => {
  const { currentUser, users } = useAuth();
  const { accessibleLeads, accessibleFollowUps, accessibleMeetings } = useCRMData();

  const [targetEmail, setTargetEmail] = useState(currentUser?.email || 'jay.sarvopaya@gmail.com');
  const [targetUser, setTargetUser] = useState(currentUser || users[0]);
  const [isDispatched, setIsDispatched] = useState(false);
  const [dispatchedItem, setDispatchedItem] = useState<EmailNotificationItem | null>(null);
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);

  if (!isOpen) return null;

  const todayStr = localDateStr();
  const todayMeetings = accessibleMeetings.filter((m) => m.date === todayStr);
  const todayFollowUps = accessibleFollowUps.filter(
    (f) => f.dueDate === todayStr && f.status === 'PENDING'
  );
  const urgentLeads = accessibleLeads.filter(
    (l) => (l.priority === 'URGENT' || l.priority === 'HIGH') && l.stage !== 'WON' && l.stage !== 'LOST'
  );

  const handleSendMorningBrief = () => {
    const updatedUser = { ...targetUser, email: targetEmail };
    const result = EmailNotificationService.triggerMorningDailyBrief(
      updatedUser,
      todayMeetings,
      todayFollowUps,
      urgentLeads,
      window.location.origin
    );
    setDispatchedItem(result);
    setIsDispatched(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden my-8">
        {/* Header */}
        <div className="flex items-center justify-between p-5 bg-[#0F1115] text-white border-b-2 border-brand">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-brand">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black tracking-tight">Automated Morning Daily Brief</h3>
                <span className="px-2 py-0.5 rounded text-xs font-bold bg-brand text-white">
                  DAILY 08:30 AM CRON
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Dispatches today&apos;s active tasks, calendar meetings, and urgent deals straight to your inbox.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Today's Agenda Snapshot */}
          <div className="grid grid-cols-3 gap-3">
            <div className="p-3.5 bg-violet-50/80 border border-violet-200/90 rounded-xl text-center">
              <span className="text-xs font-bold text-violet-700 uppercase tracking-wider block">
                Today&apos;s Meetings
              </span>
              <div className="text-2xl tabular-nums font-black text-violet-900 mt-1">{todayMeetings.length}</div>
              <span className="text-xs text-violet-600">Calendar Demos</span>
            </div>

            <div className="p-3.5 bg-amber-50/80 border border-amber-200/90 rounded-xl text-center">
              <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">
                Pending Follow-ups
              </span>
              <div className="text-2xl tabular-nums font-black text-amber-900 mt-1">{todayFollowUps.length}</div>
              <span className="text-xs text-amber-600">Client Check-ins</span>
            </div>

            <div className="p-3.5 bg-red-50/80 border border-red-200/90 rounded-xl text-center">
              <span className="text-xs font-bold text-red-700 uppercase tracking-wider block">
                High Priority Deals
              </span>
              <div className="text-2xl tabular-nums font-black text-red-900 mt-1">{urgentLeads.length}</div>
              <span className="text-xs text-red-600">Active Opportunities</span>
            </div>
          </div>

          {/* Config & Recipient Selection */}
          <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
            <span className="text-xs font-bold text-slate-900 block flex items-center gap-1.5">
              <Mail className="w-4 h-4 text-brand" />
              Destination Email & Recipient Profile
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">
                  Recipient Team Member
                </label>
                <select
                  value={targetUser.id}
                  onChange={(e) => {
                    const u = users.find((x) => x.id === e.target.value);
                    if (u) {
                      setTargetUser(u);
                      setTargetEmail(u.email);
                    }
                  }}
                  className="w-full text-xs font-semibold px-3 py-2 bg-white border border-slate-300 rounded-lg outline-none"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-500 block mb-1">
                  Delivery Email Address
                </label>
                <input
                  type="email"
                  value={targetEmail}
                  onChange={(e) => setTargetEmail(e.target.value)}
                  className="w-full text-xs tabular-nums px-3 py-2 bg-white border border-slate-300 rounded-lg outline-none focus:border-brand"
                  placeholder="name@sarvopaya.com"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500 pt-1">
              <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>
                <strong>Automated Delivery:</strong> Automatically generated and dispatched every morning at 08:30 AM local time via Cloud Function Cron.
              </span>
            </div>
          </div>

          {/* Success or Preview State */}
          {isDispatched && dispatchedItem && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-emerald-800 text-xs font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Morning Daily Brief dispatched to {targetEmail}!</span>
                </div>
                <button
                  onClick={() => setShowHtmlPreview(!showHtmlPreview)}
                  className="text-xs font-bold text-emerald-700 underline flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{showHtmlPreview ? 'Hide HTML Preview' : 'View Email Preview'}</span>
                </button>
              </div>
              <p className="text-xs text-emerald-700">
                Subject: <em>{dispatchedItem.subject}</em>
              </p>
            </div>
          )}

          {/* HTML Preview Render */}
          {showHtmlPreview && dispatchedItem && (
            <div className="border border-slate-200 rounded-xl overflow-hidden max-h-80 overflow-y-auto p-4 bg-slate-100">
              <div
                dangerouslySetInnerHTML={{ __html: dispatchedItem.htmlBody }}
                className="bg-white rounded-lg shadow-sm"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            Close
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSendMorningBrief}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#0F1115] hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <Send className="w-3.5 h-3.5 text-brand" />
              <span>{isDispatched ? 'Resend Today’s Brief Now' : 'Send Today’s Morning Brief Now'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
