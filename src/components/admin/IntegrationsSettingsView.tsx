import { localDateStr } from '../../utils/dates';
import React, { useState, useEffect } from 'react';
import {
  Mail,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Key,
  Clock,
  Send,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  MessageSquare,
  Database,
  Info,
  Inbox,
  X,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseEnabled } from '../../lib/supabase';
import { ImportBrowserData } from './ImportBrowserData';
import { EmailNotificationService } from '../../services/emailNotificationService';
import { EmailNotificationItem } from '../../types/emailNotifications';
import { formatDate } from '../../utils/timezone';
import { EmptyState } from '../common/EmptyState';
import {
  DiscordNotificationService,
  DiscordWebhookConfig,
  DiscordDispatchLog,
} from '../../services/discordNotificationService';

const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; id?: string }> = ({ checked, onChange, label, id }) => (
  <button
    id={id}
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${checked ? 'bg-brand' : 'bg-slate-300'}`}
  >
    <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${checked ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
  </button>
);

const SettingRow: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({ title, description, children }) => (
  <div className="flex items-center justify-between gap-4 py-3">
    <div className="min-w-0">
      <div className="text-sm font-semibold text-ink">{title}</div>
      {description && <div className="text-xs text-slate-600 mt-0.5">{description}</div>}
    </div>
    {children}
  </div>
);

export const IntegrationsSettingsView: React.FC = () => {
  const [tab, setTab] = useState<'discord' | 'email' | 'brevo' | 'data'>('discord');
  const [showWebhook, setShowWebhook] = useState(false);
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
    setBrevoStatus('IDLE');
    setBrevoMessage('Saved on this device only. No contacts were sent to Brevo: contact sync is not active in this version.');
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
        `Sample created: a “lead assigned” email for ${targetUser.name} about “${targetLead.company}” was added to the log below. Nothing was emailed.`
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
        `Sample created: a meeting reminder for ${targetUser.name} was added to the log below. Nothing was emailed.`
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
        `Sample created: a morning brief for ${targetUser.name} was added to the log below. Nothing was emailed.`
      );
      setTimeout(() => setTestNotice(null), 5000);
    }, 600);
  };

  const discordActive = discordConfig.enabled && !!discordConfig.webhookUrl;
  const sentCount = discordLogs.filter((l) => l.status === 'SENT').length;

  const tabs = [
    { id: 'discord', label: 'Discord' },
    { id: 'email', label: 'Email alerts' },
    { id: 'brevo', label: 'Brevo' },
    ...(isSupabaseEnabled ? [{ id: 'data', label: 'Data import' }] : []),
  ] as { id: typeof tab; label: string }[];

  const overview = [
    {
      id: 'discord' as const, icon: MessageSquare, tone: 'bg-[#5865F2]/10 text-[#5865F2]', name: 'Discord',
      status: discordActive ? 'Active' : discordConfig.webhookUrl ? 'Paused' : 'Not set up',
      good: discordActive,
      note: discordActive ? `Posting to ${discordConfig.channelName || 'your channel'}` : 'Lead updates are not posted',
    },
    {
      id: 'email' as const, icon: Mail, tone: 'bg-amber-50 text-amber-600', name: 'Email alerts',
      status: 'Preview only', good: false,
      note: `${mailQueue.length} logged here, none delivered`,
    },
    {
      id: 'brevo' as const, icon: Database, tone: 'bg-blue-50 text-blue-600', name: 'Brevo sync',
      status: 'Not active', good: false,
      note: 'Contact sync is not part of this version',
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-description">Where STON sends updates, and tools for your data.</p>
      </div>

      {/* Status overview: what is actually on, at a glance */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {overview.map((o) => {
          const Icon = o.icon;
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => setTab(o.id)}
              className={`card text-left p-4 flex items-start gap-3 cursor-pointer hover:border-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${tab === o.id ? 'ring-2 ring-brand/30 !border-brand/40' : ''}`}
            >
              <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${o.tone}`} aria-hidden="true"><Icon className="w-4 h-4" /></span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-ink">{o.name}</span>
                  <span className={`inline-flex items-center gap-1 text-xs font-medium ${o.good ? 'text-emerald-700' : 'text-slate-600'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${o.good ? 'bg-emerald-500' : 'bg-slate-400'}`} aria-hidden="true" />{o.status}
                  </span>
                </span>
                <span className="block text-xs text-slate-600 mt-0.5">{o.note}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div role="tablist" aria-label="Settings sections" className="relative flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`-mb-px py-2.5 px-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 rounded-t focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
              tab === t.id ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {testNotice && (
        <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="font-medium">{testNotice}</span>
        </div>
      )}

      {/* ───────────── Discord ───────────── */}
      {tab === 'discord' && (
        <div className="grid gap-4 lg:grid-cols-5">
          <form onSubmit={handleSaveDiscord} className="card p-5 lg:col-span-3 space-y-4">
            <div>
              <h2 className="section-title">Discord channel</h2>
              <p className="text-sm text-slate-600 mt-0.5">Post a short message to your sales channel when a lead changes.</p>
            </div>

            <div>
              <label htmlFor="dc-url" className="label-sm">Webhook URL</label>
              <div className="relative">
                <input
                  id="dc-url"
                  type={showWebhook ? 'url' : 'password'}
                  autoComplete="off"
                  value={discordConfig.webhookUrl}
                  onChange={(e) => setDiscordConfig({ ...discordConfig, webhookUrl: e.target.value })}
                  placeholder="https://discord.com/api/webhooks/…"
                  className="input font-mono pr-10"
                />
                <button type="button" onClick={() => setShowWebhook((v) => !v)} aria-label={showWebhook ? 'Hide webhook URL' : 'Show webhook URL'} className="absolute right-2 top-1.5 p-1 text-slate-500 hover:text-ink cursor-pointer rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
                  {showWebhook ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-xs text-slate-600 mt-1">In Discord: Channel settings → Integrations → Webhooks → New webhook → Copy URL. Treat it like a password: anyone with it can post to your channel.</p>
            </div>

            <div>
              <label htmlFor="dc-channel" className="label-sm">Channel name <span className="font-normal text-slate-500">(for your reference)</span></label>
              <input id="dc-channel" type="text" value={discordConfig.channelName || ''} onChange={(e) => setDiscordConfig({ ...discordConfig, channelName: e.target.value })} placeholder="#sales-feed" className="input sm:max-w-xs" />
            </div>

            <div className="divide-y divide-line border-y border-line">
              <SettingRow title="Send to Discord" description="Master switch. Turn off to pause everything below.">
                <Switch label="Send to Discord" checked={discordConfig.enabled} onChange={(v) => setDiscordConfig({ ...discordConfig, enabled: v })} />
              </SettingRow>
              <SettingRow title="Stage changes" description="A lead moves to a new pipeline stage.">
                <Switch label="Notify on stage changes" checked={discordConfig.notifyOnStageChange} onChange={(v) => setDiscordConfig({ ...discordConfig, notifyOnStageChange: v })} />
              </SettingRow>
              <SettingRow title="Deals won" description="A deal is closed as won.">
                <Switch label="Notify on deals won" checked={discordConfig.notifyOnDealWon} onChange={(v) => setDiscordConfig({ ...discordConfig, notifyOnDealWon: v })} />
              </SettingRow>
              <SettingRow title="New leads" description="A lead is added to the CRM.">
                <Switch label="Notify on new leads" checked={discordConfig.notifyOnLeadCreation} onChange={(v) => setDiscordConfig({ ...discordConfig, notifyOnLeadCreation: v })} />
              </SettingRow>
            </div>

            {discordNotice && (
              <div role="status" className={`p-3 rounded-xl border text-sm flex items-start gap-2 ${discordNotice.success ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
                {discordNotice.success ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" /> : <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />}
                <span>{discordNotice.message}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="btn btn-primary btn-md"><Check className="w-4 h-4" aria-hidden="true" /> Save changes</button>
              <button type="button" disabled={testingDiscord || !discordConfig.webhookUrl} onClick={handleTestDiscordWebhook} className="btn btn-secondary btn-md disabled:opacity-50">
                {testingDiscord ? <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Send className="w-4 h-4" aria-hidden="true" />}
                Send a test message
              </button>
            </div>
          </form>

          <section className="card p-5 lg:col-span-2" aria-labelledby="dc-activity">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 id="dc-activity" className="section-title">Recent activity</h2>
              <button type="button" onClick={refreshDiscordLogs} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-ink cursor-pointer">
                <RefreshCw className="w-3 h-3" aria-hidden="true" /> Refresh
              </button>
            </div>
            {discordLogs.length === 0 ? (
              <EmptyState compact icon={Inbox} title="Nothing sent yet" description="Change a lead’s stage, or send a test message, and it will show up here." />
            ) : (
              <>
                <p className="text-xs text-slate-600 mb-2">{sentCount} of {discordLogs.length} delivered</p>
                <ul className="divide-y divide-line max-h-[26rem] overflow-y-auto -mx-1 px-1">
                  {discordLogs.map((log) => (
                    <li key={log.id} className="py-2.5 flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-ink truncate">{log.leadCompany}</div>
                        <div className="text-xs text-slate-600 truncate">
                          {log.event}{log.oldStage && log.newStage ? ` · ${log.oldStage} → ${log.newStage}` : ''}
                        </div>
                        <div className="text-xs text-slate-500">{formatDate(log.timestamp)}</div>
                      </div>
                      <span className={`badge shrink-0 ${log.status === 'SENT' ? 'badge-green' : log.status === 'FAILED' ? 'badge-red' : 'badge-slate'}`}>
                        {log.status === 'SENT' ? 'Delivered' : log.status === 'FAILED' ? 'Failed' : 'Not sent'}
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>
      )}

      {/* ───────────── Email alerts ───────────── */}
      {tab === 'email' && (
        <div className="space-y-4">
          <div role="note" className="flex gap-3 p-4 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
            <p><strong className="font-semibold">Preview mode.</strong> These alerts are built and logged here so you can see exactly what would be sent. No email is delivered to anyone yet.</p>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {[
              { title: 'Morning brief', when: 'Every day, 8:30 AM', text: 'Today’s meetings, follow-ups and urgent leads in one email.', icon: Sparkles, run: handleTestMorningBrief },
              { title: 'Lead assigned', when: 'When a lead is created or reassigned', text: 'Tells the new owner which lead is theirs.', icon: Send, run: handleTestLeadAssignedAlert },
              { title: 'Meeting reminder', when: '15 minutes before a meeting', text: 'A nudge with the time and meeting link.', icon: Clock, run: handleTestMeetingAlert },
            ].map((a) => {
              const Icon = a.icon;
              return (
                <div key={a.title} className="card p-4 flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span className="w-9 h-9 rounded-lg bg-brand-light text-brand flex items-center justify-center shrink-0" aria-hidden="true"><Icon className="w-4 h-4" /></span>
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{a.title}</h3>
                      <p className="text-xs text-slate-600">{a.when}</p>
                    </div>
                  </div>
                  <p className="text-sm text-slate-600 flex-1">{a.text}</p>
                  <button type="button" onClick={a.run} disabled={isSimulatingFunction} className="btn btn-secondary btn-sm self-start disabled:opacity-50">Create a sample</button>
                </div>
              );
            })}
          </div>

          <section className="card" aria-labelledby="mail-log">
            <div className="flex items-center justify-between gap-2 px-5 pt-4 pb-3">
              <h2 id="mail-log" className="section-title">Alert log <span className="font-normal text-slate-500">({mailQueue.length})</span></h2>
              <button type="button" onClick={refreshMailQueue} className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-ink cursor-pointer">
                <RefreshCw className="w-3 h-3" aria-hidden="true" /> Refresh
              </button>
            </div>
            {mailQueue.length === 0 ? (
              <EmptyState compact icon={Mail} title="No alerts yet" description="Create a sample above to see what a notification email looks like." />
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {mailQueue.slice(0, 8).map((mail) => (
                  <li key={mail.id}>
                    <button type="button" onClick={() => setSelectedMail(mail)} className="w-full px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 cursor-pointer focus-visible:outline-none focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand">
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-ink truncate">{mail.subject}</span>
                        <span className="block text-xs text-slate-600 truncate">To {mail.recipientName} &lt;{mail.recipientEmail}&gt;</span>
                      </span>
                      <span className="flex items-center gap-2 shrink-0">
                        <span className="badge badge-slate">{({ LEAD_ASSIGNED: 'Lead assigned', MORNING_DAILY_BRIEF: 'Morning brief', MEETING_APPROACHING: 'Meeting', LEAD_STATUS_UPDATE: 'Status update' } as Record<string, string>)[mail.triggerType] || 'Alert'}</span>
                        <span className="hidden sm:inline text-xs text-slate-500">{formatDate(mail.sentAt || mail.createdAt)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* ───────────── Brevo ───────────── */}
      {tab === 'brevo' && (
        <form onSubmit={handleSaveBrevo} className="card p-5 max-w-2xl space-y-4">
          <div>
            <h2 className="section-title">Brevo contact sync</h2>
            <p className="text-sm text-slate-600 mt-0.5">Keep your contacts and deal stages in Brevo up to date for email marketing.</p>
          </div>
          <div role="note" className="flex gap-3 p-3 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" aria-hidden="true" />
            <p><strong className="font-semibold">Not active yet.</strong> Syncing needs a server-side component that isn’t part of this version, so nothing is sent to Brevo. Saving below only stores your choices on this device.</p>
          </div>
          <div>
            <label htmlFor="brevo-key" className="label-sm">Brevo API key</label>
            <div className="relative">
              <Key className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
              <input id="brevo-key" type="password" autoComplete="off" value={brevoApiKey} onChange={(e) => setBrevoApiKey(e.target.value)} placeholder="xkeysib-…" className="input pl-9 font-mono" />
            </div>
            <p className="text-xs text-slate-600 mt-1">Brevo → SMTP &amp; API. The key is kept in this browser only, never in the shared database.</p>
          </div>
          <div className="border-y border-line">
            <SettingRow title="Turn on contact sync" description="Takes effect once sync is available.">
              <Switch label="Turn on Brevo contact sync" checked={brevoSyncEnabled} onChange={setBrevoSyncEnabled} />
            </SettingRow>
          </div>
          {brevoMessage && (
            <div role="status" className="p-3 bg-slate-50 border border-line rounded-xl text-sm text-slate-700 flex items-start gap-2">
              <Info className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" /> <span>{brevoMessage}</span>
            </div>
          )}
          <button type="submit" className="btn btn-primary btn-md"><Check className="w-4 h-4" aria-hidden="true" /> Save</button>
        </form>
      )}

      {/* ───────────── Data import ───────────── */}
      {tab === 'data' && <ImportBrowserData />}

      {/* Email preview (rendered in a sandboxed frame: it never runs scripts or touches the app) */}
      {selectedMail && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label={`Email preview: ${selectedMail.subject}`} onClick={() => setSelectedMail(null)}>
          <div className="modal max-w-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="min-w-0">
                <span className="badge badge-amber">Preview, not delivered</span>
                <h3 className="text-sm font-semibold text-ink mt-1.5 truncate">{selectedMail.subject}</h3>
                <p className="text-xs text-slate-600 truncate">To {selectedMail.recipientName} ({selectedMail.recipientEmail})</p>
              </div>
              <button type="button" onClick={() => setSelectedMail(null)} className="btn btn-ghost btn-sm p-1" aria-label="Close preview"><X className="w-4 h-4" /></button>
            </div>
            <div className="modal-body">
              <iframe title="Email body" sandbox="" srcDoc={selectedMail.htmlBody} className="w-full h-[55vh] rounded-lg border border-line bg-white" />
            </div>
            <div className="modal-footer">
              <button type="button" onClick={() => setSelectedMail(null)} className="btn btn-primary btn-md">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
