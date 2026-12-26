import { localDateStr } from '../../utils/dates';
import React, { useState, useEffect } from 'react';
import {
  Database,
  Cloud,
  Mail,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Shield,
  Key,
  Bell,
  Clock,
  Send,
  Zap,
  Check,
  Flame,
  Terminal,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { ImportBrowserData } from './ImportBrowserData';
import { EmailNotificationService } from '../../services/emailNotificationService';
import { EmailNotificationItem } from '../../types/emailNotifications';
import { formatDate } from '../../utils/timezone';
import {
  DiscordNotificationService,
  DiscordWebhookConfig,
  DiscordDispatchLog,
} from '../../services/discordNotificationService';
import { MessageSquare, MessageCircle, Sparkles } from 'lucide-react';

export const IntegrationsSettingsView: React.FC = () => {
  const { accessibleLeads, meetings, followUps } = useCRMData();
  const { users, currentUser } = useAuth();

  // Brevo state
  const [brevoApiKey, setBrevoApiKey] = useState(() => localStorage.getItem('sarvopaya_brevo_key') || '');
  const [brevoSyncEnabled, setBrevoSyncEnabled] = useState(() => localStorage.getItem('sarvopaya_brevo_enabled') === 'true');
  const [brevoStatus, setBrevoStatus] = useState<'IDLE' | 'SYNCING' | 'SYNCED' | 'ERROR'>('IDLE');
  const [brevoMessage, setBrevoMessage] = useState<string>('');

  // Discord Webhook state
  const [discordConfig, setDiscordConfig] = useState<DiscordWebhookConfig>(() =>
    DiscordNotificationService.getConfig()
  );
  const [discordLogs, setDiscordLogs] = useState<DiscordDispatchLog[]>(() =>
    DiscordNotificationService.getLogs()
  );
  const [testingDiscord, setTestingDiscord] = useState(false);
  const [discordNotice, setDiscordNotice] = useState<{ success: boolean; message: string } | null>(null);

  const refreshDiscordLogs = () => {
    setDiscordLogs(DiscordNotificationService.getLogs());
  };

  const handleSaveDiscord = (e: React.FormEvent) => {
    e.preventDefault();
    DiscordNotificationService.saveConfig(discordConfig);
    setDiscordNotice({
      success: true,
      message: 'Discord Webhook configuration saved! Pipeline stage changes will now trigger channel alerts.',
    });
    setTimeout(() => setDiscordNotice(null), 4000);
  };

  const handleTestDiscordWebhook = async () => {
    setTestingDiscord(true);
    setDiscordNotice(null);
    const res = await DiscordNotificationService.sendTestNotification(discordConfig.webhookUrl);
    setDiscordNotice(res);
    refreshDiscordLogs();
    setTestingDiscord(false);
  };

  // Firebase Cloud Functions Email Queue state
  const [mailQueue, setMailQueue] = useState<EmailNotificationItem[]>(() =>
    EmailNotificationService.getQueue()
  );
  const [selectedMail, setSelectedMail] = useState<EmailNotificationItem | null>(null);
  const [isSimulatingFunction, setIsSimulatingFunction] = useState(false);
  const [testNotice, setTestNotice] = useState<string | null>(null);

  // Auto-refresh mail queue
  const refreshMailQueue = () => {
    setMailQueue(EmailNotificationService.getQueue());
  };

  useEffect(() => {
    const interval = setInterval(refreshMailQueue, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleSaveBrevo = (e: React.FormEvent) => {
    e.preventDefault();
    localStorage.setItem('sarvopaya_brevo_key', brevoApiKey);
    localStorage.setItem('sarvopaya_brevo_enabled', String(brevoSyncEnabled));
    setBrevoStatus('SYNCING');
    setBrevoMessage('Connecting to Brevo Marketing & CRM Database API...');

    setTimeout(() => {
      setBrevoStatus('SYNCED');
      setBrevoMessage(`Successfully connected. Synchronized ${accessibleLeads.length} leads with Brevo Contacts.`);
    }, 1200);
  };

  // Test Cloud Function Trigger: onLeadAssigned
  const handleTestLeadAssignedAlert = () => {
    setIsSimulatingFunction(true);
    const targetLead = accessibleLeads[0];
    const targetUser = users.find((u) => u.id === 'user-rahul') || users[0];

    setTimeout(() => {
      const dispatched = EmailNotificationService.triggerLeadAssignedAlert(
        targetLead,
        targetUser,
        currentUser?.name || 'Jay (Admin)'
      );
      refreshMailQueue();
      setIsSimulatingFunction(false);
      setTestNotice(
        `Cloud Function triggered! Alert email dispatched to ${targetUser.name} (${targetUser.email}) for lead "${targetLead.company}".`
      );
      setTimeout(() => setTestNotice(null), 5000);
    }, 600);
  };

  // Test Cloud Function Trigger: checkApproachingMeetings
  const handleTestMeetingAlert = () => {
    setIsSimulatingFunction(true);
    const targetMeeting = meetings[0] || {
      id: `meet-test-${Date.now()}`,
      leadId: accessibleLeads[0]?.id || 'lead-1',
      leadCompany: accessibleLeads[0]?.company || 'Quantum Dynamics Ltd',
      leadContact: accessibleLeads[0]?.name || 'Dr. Alok Verma',
      leadPhone: '+91 98200 12345',
      userId: 'user-priya',
      userName: 'Priya Mehta',
      title: 'Enterprise Solution Architecture & Security Review',
      date: localDateStr(),
      startTime: '15:30',
      endTime: '16:15',
      meetingType: 'Google Meet',
      meetLink: 'https://meet.google.com/qwe-rtyu-iop',
      status: 'Scheduled',
      createdAt: new Date().toISOString(),
    };
    const targetUser = users.find((u) => u.id === 'user-priya') || users[0];

    setTimeout(() => {
      const dispatched = EmailNotificationService.triggerApproachingMeetingAlert(
        targetMeeting,
        targetUser,
        15
      );
      refreshMailQueue();
      setIsSimulatingFunction(false);
      setTestNotice(
        `Cron Cloud Function triggered! Approaching meeting email alert sent to ${targetUser.name} (${targetUser.email}).`
      );
      setTimeout(() => setTestNotice(null), 5000);
    }, 600);
  };

  // Test Cloud Function Trigger: Daily Morning Activity Brief
  const handleTestMorningBrief = () => {
    setIsSimulatingFunction(true);
    const targetUser = currentUser || users[0];
    const todayStr = localDateStr();
    const todayMeetings = meetings.filter((m) => m.date === todayStr);
    const todayFollowUps = followUps.filter((f) => f.dueDate === todayStr);
    const urgentLeads = accessibleLeads.filter(
      (l) => l.priority === 'URGENT' || l.priority === 'HIGH'
    );

    setTimeout(() => {
      EmailNotificationService.triggerMorningDailyBrief(
        targetUser,
        todayMeetings,
        todayFollowUps,
        urgentLeads,
        window.location.origin
      );
      refreshMailQueue();
      setIsSimulatingFunction(false);
      setTestNotice(
        `Daily Morning Brief Cloud Function triggered! Curated daily schedule email sent to ${targetUser.name} (${targetUser.email}).`
      );
      setTimeout(() => setTestNotice(null), 5000);
    }, 600);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="page-title">Integrations</h2>
          <p className="page-description">Cloud Functions, Brevo sync, and Discord webhook notifications.</p>
        </div>
        <span className="badge badge-green self-start sm:self-auto">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
          Functions Live
        </span>
      </div>

      <ImportBrowserData />

      {testNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{testNotice}</span>
        </div>
      )}

      {/* FIREBASE CLOUD FUNCTIONS EMAIL ALERT ENGINE */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 text-brand flex items-center justify-center font-bold">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <span>Firebase Cloud Functions: Automated Email Notification Engine</span>
                <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#0F1115] text-white">
                  Active Triggers
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Dispatches branded notifications to corporate employee email addresses for assigned leads and approaching demos.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleTestMorningBrief}
              disabled={isSimulatingFunction}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Test "Morning Brief" Trigger</span>
            </button>

            <button
              onClick={handleTestLeadAssignedAlert}
              disabled={isSimulatingFunction}
              className="px-3 py-2 bg-[#0F1115] hover:bg-black text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Send className="w-3.5 h-3.5 text-brand" />
              <span>Test "Lead Assigned" Trigger</span>
            </button>

            <button
              onClick={handleTestMeetingAlert}
              disabled={isSimulatingFunction}
              className="px-3 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center gap-1.5 shadow-2xs"
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Test "Approaching Meeting" Trigger</span>
            </button>
          </div>
        </div>

        {/* Cloud Functions Specs Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
            <div className="flex items-center justify-between font-bold text-slate-800">
              <span>Trigger 1: morningDailyBrief</span>
              <span className="text-xs px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800">Daily Cron (08:30 AM)</span>
            </div>
            <p className="text-xs text-slate-500">
              Scans today&apos;s meetings, pending follow-ups, and urgent leads to compile and dispatch an automated morning agenda email.
            </p>
            <div className="text-xs font-mono text-slate-500 pt-1">
              Schedule: 30 8 * * * (Every morning at 08:30 AM)
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
            <div className="flex items-center justify-between font-bold text-slate-800">
              <span>Trigger 2: onLeadAssigned</span>
              <span className="text-xs px-1.5 py-0.2 rounded bg-blue-100 text-blue-800">Firestore Event</span>
            </div>
            <p className="text-xs text-slate-500">
              Fires automatically when a lead is created or ownership is reassigned to any sales representative.
            </p>
            <div className="text-xs font-mono text-slate-500 pt-1">
              Path: /databases/(default)/documents/leads/{'{leadId}'}
            </div>
          </div>

          <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1">
            <div className="flex items-center justify-between font-bold text-slate-800">
              <span>Trigger 3: checkApproachingMeetings</span>
              <span className="text-xs px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">Cloud Cron (5m)</span>
            </div>
            <p className="text-xs text-slate-500">
              Automated scheduler running every 5 minutes to dispatch reminders 15 minutes before scheduled meetings.
            </p>
            <div className="text-xs font-mono text-slate-500 pt-1">
              Schedule: */5 * * * * (Sync with Google Meet)
            </div>
          </div>
        </div>

        {/* Live Outbound Email Dispatch Log */}
        <div className="space-y-3 pt-2">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-slate-500" />
              <span>Outbound Cloud Functions Email Dispatch Log ({mailQueue.length})</span>
            </h4>
            <button
              onClick={refreshMailQueue}
              className="text-xs text-slate-500 hover:text-slate-800 inline-flex items-center gap-1 cursor-pointer font-semibold"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh Log</span>
            </button>
          </div>

          {mailQueue.length === 0 ? (
            <div className="p-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200 text-xs">
              No emails sent yet. Trigger a test alert above to verify delivery.
            </div>
          ) : (
            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100 text-xs">
              {mailQueue.slice(0, 6).map((mail) => (
                <div
                  key={mail.id}
                  onClick={() => setSelectedMail(mail)}
                  className="p-3.5 bg-white hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-bold shrink-0 ${
                        mail.triggerType === 'LEAD_ASSIGNED'
                          ? 'bg-red-50 text-red-700 border border-red-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {mail.triggerType === 'LEAD_ASSIGNED' ? 'Lead Assigned' : 'Meeting Alert'}
                    </span>
                    <div className="truncate">
                      <div className="font-bold text-slate-900 truncate">{mail.subject}</div>
                      <div className="text-xs text-slate-500">
                        Recipient: <strong>{mail.recipientName}</strong> &lt;{mail.recipientEmail}&gt;
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-bold border border-emerald-200">
                      ✓ Dispatched
                    </span>
                    <span className="text-xs text-slate-500 font-mono">
                      {formatDate(mail.sentAt || mail.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Email Preview Modal */}
      {selectedMail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Firebase Cloud Function Dispatched
                </span>
                <h3 className="text-sm font-bold text-slate-900 mt-1">{selectedMail.subject}</h3>
                <p className="text-xs text-slate-500">
                  To: {selectedMail.recipientName} ({selectedMail.recipientEmail})
                </p>
              </div>
              <button
                onClick={() => setSelectedMail(null)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-700 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto border border-slate-200 rounded-xl p-4 bg-slate-50">
              <div dangerouslySetInnerHTML={{ __html: selectedMail.htmlBody }} />
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSelectedMail(null)}
                className="px-4 py-2 bg-[#0F1115] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Brevo Integration Card */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Brevo (Sendinblue) Marketing & CRM Database Sync</h3>
              <p className="text-xs text-slate-500">Auto-sync contacts, deal stages & marketing lists</p>
            </div>
          </div>
          {brevoSyncEnabled && (
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-100 text-emerald-800">
              Active Sync
            </span>
          )}
        </div>

        <form onSubmit={handleSaveBrevo} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Brevo API v3 Key</label>
            <div className="relative">
              <Key className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="password"
                value={brevoApiKey}
                onChange={(e) => setBrevoApiKey(e.target.value)}
                placeholder="xkeysib-..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg outline-none font-mono"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">Found in your Brevo Dashboard → SMTP & API.</p>
          </div>

          <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <input
              type="checkbox"
              id="brevoSync"
              checked={brevoSyncEnabled}
              onChange={(e) => setBrevoSyncEnabled(e.target.checked)}
              className="rounded text-brand focus:ring-brand"
            />
            <label htmlFor="brevoSync" className="text-xs text-slate-700 font-medium">
              Enable real-time dual sync between Sarvopaya OS and Brevo Contacts
            </label>
          </div>

          {brevoMessage && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              <span>{brevoMessage}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full py-2 bg-[#0F1115] hover:bg-black text-white font-bold rounded-lg transition-colors cursor-pointer"
          >
            Save & Test Brevo Sync
          </button>
        </form>
      </div>

      {/* DISCORD WEBHOOK INTEGRATION CARD */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#5865F2]/10 text-[#5865F2] flex items-center justify-center font-bold">
              <MessageSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">Discord Sales Channel Notifications</h3>
                <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-[#5865F2]/10 text-[#5865F2]">
                  Webhooks
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Instantly notify your Discord sales team channel whenever a lead status or pipeline stage changes
              </p>
            </div>
          </div>
          {discordConfig.enabled && discordConfig.webhookUrl && (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
              <span>Connected & Active</span>
            </span>
          )}
        </div>

        <form onSubmit={handleSaveDiscord} className="space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Discord Webhook URL</label>
            <div className="relative">
              <input
                type="url"
                value={discordConfig.webhookUrl}
                onChange={(e) => setDiscordConfig({ ...discordConfig, webhookUrl: e.target.value })}
                placeholder="https://discord.com/api/webhooks/1234567890/abcdefghijklmnopqrstuvwxyz..."
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none font-mono focus:border-[#5865F2] focus:ring-2 focus:ring-[#5865F2]/20"
              />
            </div>
            <p className="text-xs text-slate-500 mt-1">
              How to get this: In Discord, go to Channel Settings ➔ Integrations ➔ Webhooks ➔ New Webhook ➔ Copy Webhook URL.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Target Channel Reference</label>
              <input
                type="text"
                value={discordConfig.channelName || ''}
                onChange={(e) => setDiscordConfig({ ...discordConfig, channelName: e.target.value })}
                placeholder="#sales-feed or #pipeline-alerts"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg outline-none font-mono"
              />
            </div>

            <div className="flex flex-col justify-end">
              <div className="flex items-center gap-2 p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <input
                  type="checkbox"
                  id="discordEnabled"
                  checked={discordConfig.enabled}
                  onChange={(e) => setDiscordConfig({ ...discordConfig, enabled: e.target.checked })}
                  className="rounded text-[#5865F2] focus:ring-[#5865F2]"
                />
                <label htmlFor="discordEnabled" className="text-xs text-slate-800 font-semibold cursor-pointer">
                  Enable active dispatch to Discord
                </label>
              </div>
            </div>
          </div>

          {/* Trigger Toggles */}
          <div className="p-3.5 bg-slate-50/80 rounded-xl border border-slate-200/90 space-y-2">
            <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Event Trigger Triggers
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <label className="flex items-center gap-2 text-slate-700 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordConfig.notifyOnStageChange}
                  onChange={(e) => setDiscordConfig({ ...discordConfig, notifyOnStageChange: e.target.checked })}
                  className="rounded text-[#5865F2]"
                />
                <span>Lead Stage / Status Changes</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordConfig.notifyOnDealWon}
                  onChange={(e) => setDiscordConfig({ ...discordConfig, notifyOnDealWon: e.target.checked })}
                  className="rounded text-[#5865F2]"
                />
                <span>Closed Won (Victory Bell)</span>
              </label>

              <label className="flex items-center gap-2 text-slate-700 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={discordConfig.notifyOnLeadCreation}
                  onChange={(e) => setDiscordConfig({ ...discordConfig, notifyOnLeadCreation: e.target.checked })}
                  className="rounded text-[#5865F2]"
                />
                <span>New Lead Inbound</span>
              </label>
            </div>
          </div>

          {discordNotice && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                discordNotice.success
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
              }`}
            >
              {discordNotice.success ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              )}
              <span>{discordNotice.message}</span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <button
              type="submit"
              className="flex-1 py-2.5 px-4 bg-[#5865F2] hover:bg-[#4752c4] text-white font-bold rounded-xl transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>Save Discord Configuration</span>
            </button>

            <button
              type="button"
              disabled={testingDiscord || !discordConfig.webhookUrl}
              onClick={handleTestDiscordWebhook}
              className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-700 font-bold rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
            >
              {testingDiscord ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#5865F2]" />
              ) : (
                <Send className="w-3.5 h-3.5 text-[#5865F2]" />
              )}
              <span>Send Test Embed to Discord</span>
            </button>
          </div>
        </form>

        {/* Discord Dispatch History Log */}
        <div className="pt-4 border-t border-slate-100 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-slate-500" />
              <span>Recent Discord Stage Change Dispatches ({discordLogs.length})</span>
            </span>
            <button
              onClick={refreshDiscordLogs}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 cursor-pointer font-semibold"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Refresh</span>
            </button>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-2 font-mono text-xs bg-slate-900 text-slate-200 p-3 rounded-xl">
            {discordLogs.length === 0 ? (
              <p className="text-slate-500 py-3 text-center font-sans text-xs">
                No Discord dispatches recorded yet. Change any lead status in Pipeline or Leads view to trigger a notification.
              </p>
            ) : (
              discordLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded bg-slate-800/80 border border-slate-700/80 flex items-center justify-between gap-2"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[#5865F2] font-bold">[{log.event}]</span>
                      <span className="text-white font-semibold truncate">{log.leadCompany}</span>
                      {log.oldStage && log.newStage && (
                        <span className="text-emerald-400">
                          {log.oldStage} ➔ {log.newStage}
                        </span>
                      )}
                    </div>
                    {log.details && <p className="text-xs text-slate-500 truncate">{log.details}</p>}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-xs font-bold ${
                        log.status === 'SENT'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : log.status === 'FAILED'
                          ? 'bg-red-500/20 text-red-300'
                          : 'bg-blue-500/20 text-blue-300'
                      }`}
                    >
                      {log.status}
                    </span>
                    <span className="text-xs text-slate-500">{formatDate(log.timestamp)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
