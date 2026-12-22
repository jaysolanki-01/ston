/**
 * Firebase Cloud Functions Service: Email Notification Queue & Simulation
 * 
 * Provides automated Cloud Function triggers:
 * 1. onLeadAssigned (Firestore trigger on /leads/{leadId} onWrite/onCreate):
 *    - Automatically sends rich corporate notification email to the assigned employee's official email address.
 * 2. checkApproachingMeetings (Scheduled Cron Function every 5 minutes):
 *    - Scans for meetings scheduled within the next 15-30 minutes and dispatches approaching meeting alerts.
 */

import { EmailNotificationItem, EmailTriggerType } from '../types/emailNotifications';
import { User, Lead, Meeting, FollowUp, Activity } from '../types';
import { formatCurrency, formatDate } from '../utils/timezone';

const STORAGE_KEY = 'sarvopaya_cloud_function_mail_queue';

/** End time (HH:mm) derived from start time + duration. */
function meetingEnd(m: { time: string; durationMinutes: number }): string {
  const [h, min] = (m.time || '00:00').split(':').map(Number);
  const total = h * 60 + min + (m.durationMinutes || 30);
  return `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export class EmailNotificationService {
  /**
   * Retrieves current email queue (stored in Firestore / Local Cache)
   */
  static getQueue(): EmailNotificationItem[] {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }

  /**
   * Save items to mail queue
   */
  static saveQueue(items: EmailNotificationItem[]) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }

  /**
   * Cloud Function Trigger: onLeadAssigned
   * Triggered when a new lead is assigned or ownership is transferred to an employee.
   */
  static triggerLeadAssignedAlert(
    lead: Lead,
    assignedUser: User,
    assignedByUserName: string = 'Jay (Admin)'
  ): EmailNotificationItem {
    const subject = `🎯 [New Lead Assigned] ${lead.company} - ${formatCurrency(lead.dealValue, lead.currency)}`;

    const textBody = `
Hello ${assignedUser.name},

A new sales opportunity has been assigned to you on Sarvopaya CRM by ${assignedByUserName}.

Lead Overview:
- Company: ${lead.company}
- Contact Person: ${lead.name}
- Phone: ${lead.phone}
- Official Email: ${lead.email}
- Location: ${lead.city}, ${lead.country} (Client Timezone: ${lead.timezone})
- Estimated Deal Value: ${formatCurrency(lead.dealValue, lead.currency)}
- Priority: ${lead.priority}
- Stage: ${lead.stage.replace(/_/g, ' ')}
- Requirement: ${lead.requirement || 'N/A'}

Action Required:
Please review this opportunity, verify client timezone, and initiate primary contact within 15 minutes.
    `.trim();

    const htmlBody = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
  <div style="background: #0F1115; padding: 20px 24px; border-bottom: 3px solid #0878F9;">
    <div style="display: flex; align-items: center; justify-content: space-between;">
      <span style="color: #ffffff; font-weight: 900; font-size: 18px; letter-spacing: 0.05em;">SARVOPAYA</span>
      <span style="color: #ffffff; font-size: 11px; background: rgba(8, 120, 249, 0.2); border: 1px solid #0878F9; padding: 3px 8px; border-radius: 6px; font-weight: bold;">NEW LEAD ALERT</span>
    </div>
  </div>

  <div style="padding: 24px; color: #1e293b;">
    <h2 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">New Sales Lead Assigned To You</h2>
    <p style="margin: 0 0 16px; font-size: 13px; color: #64748b;">
      Assigned by <strong>${assignedByUserName}</strong> to <strong>${assignedUser.name}</strong> (${assignedUser.email}).
    </p>

    <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <tr>
          <td style="padding: 6px 0; color: #64748b; width: 140px; font-weight: 600;">Target Company:</td>
          <td style="padding: 6px 0; color: #0f172a; font-weight: bold;">${lead.company}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Contact Name:</td>
          <td style="padding: 6px 0; color: #0f172a;">${lead.name}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Phone / WhatsApp:</td>
          <td style="padding: 6px 0; color: #0f172a;"><a href="tel:${lead.phone}" style="color: #0284c7; text-decoration: none;">${lead.phone}</a></td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Contact Email:</td>
          <td style="padding: 6px 0; color: #0f172a;"><a href="mailto:${lead.email}" style="color: #0284c7; text-decoration: none;">${lead.email}</a></td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Opportunity Value:</td>
          <td style="padding: 6px 0; color: #166534; font-weight: 800; font-family: monospace;">${formatCurrency(lead.dealValue, lead.currency)}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Location & Timezone:</td>
          <td style="padding: 6px 0; color: #0f172a;">${lead.city}, ${lead.country} (${lead.timezone})</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #64748b; font-weight: 600;">Lead Priority:</td>
          <td style="padding: 6px 0; color: #991b1b; font-weight: bold;">${lead.priority}</td>
        </tr>
      </table>
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a href="https://sarvopaya.com/leads/${lead.id}" style="display: inline-block; background: #0F1115; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: bold; font-size: 13px;">
        Open Lead in Sarvopaya Workspace &rarr;
      </a>
    </div>
  </div>

  <div style="background: #f1f5f9; padding: 12px 24px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0;">
    Automated notification dispatched via Firebase Cloud Functions · Sarvopaya Sales OS
  </div>
</div>
    `.trim();

    const queueItem: EmailNotificationItem = {
      id: `email-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      recipientEmail: assignedUser.email,
      recipientName: assignedUser.name,
      recipientUserId: assignedUser.id,
      subject,
      htmlBody,
      textBody,
      triggerType: 'LEAD_ASSIGNED',
      entityId: lead.id,
      entityName: lead.company,
      status: 'SENT', // Dispatched immediately via Cloud Function
      sentAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const currentQueue = this.getQueue();
    this.saveQueue([queueItem, ...currentQueue]);
    return queueItem;
  }

  /**
   * Cloud Function Scheduled Trigger: checkApproachingMeetings
   * Scans upcoming meetings and sends an approaching alert to the employee.
   */
  static triggerApproachingMeetingAlert(
    meeting: Meeting,
    user: User,
    minutesRemaining: number = 15
  ): EmailNotificationItem {
    const subject = `⏰ [Upcoming Meeting in ${minutesRemaining}m] ${meeting.title} with ${meeting.leadCompany}`;

    const textBody = `
Hello ${user.name},

Reminder: You have a client meeting scheduled in ${minutesRemaining} minutes.

Meeting Details:
- Title: ${meeting.title}
- Company: ${meeting.leadCompany}
- Contact Person: ${meeting.leadName}
- Time: Today at ${meeting.time} (Duration until ${meetingEnd(meeting)})
- Platform: ${meeting.meetingType}
- Meeting Link: ${meeting.googleMeetUrl || 'Direct client dial: ' + (meeting.leadEmail || 'client')}

Preparation Checklist:
1. Verify audio and camera equipment
2. Review past interaction notes and current deal stage
3. Have product presentation/demo ready
    `.trim();

    const htmlBody = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
  <div style="background: #0F1115; padding: 20px 24px; border-bottom: 3px solid #0878F9;">
    <div style="display: flex; align-items: center; justify-content: space-between;">
      <span style="color: #ffffff; font-weight: 900; font-size: 18px; letter-spacing: 0.05em;">SARVOPAYA</span>
      <span style="color: #ffffff; font-size: 11px; background: rgba(245, 158, 11, 0.2); border: 1px solid #f59e0b; padding: 3px 8px; border-radius: 6px; font-weight: bold; color: #fbbf24;">MEETING IN ${minutesRemaining} MIN</span>
    </div>
  </div>

  <div style="padding: 24px; color: #1e293b;">
    <h2 style="margin: 0 0 8px; font-size: 18px; color: #0f172a;">Approaching Client Meeting Alert</h2>
    <p style="margin: 0 0 16px; font-size: 13px; color: #64748b;">
      Dear <strong>${user.name}</strong>, your client demonstration session commences shortly.
    </p>

    <div style="background: #fffbeb; border: 1px solid #fef3c7; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
      <table style="width: 100%; border-collapse: collapse; font-size: 13px;">
        <tr>
          <td style="padding: 6px 0; color: #92400e; width: 130px; font-weight: 600;">Meeting Title:</td>
          <td style="padding: 6px 0; color: #451a03; font-weight: bold;">${meeting.title}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #92400e; font-weight: 600;">Client Company:</td>
          <td style="padding: 6px 0; color: #451a03; font-weight: bold;">${meeting.leadCompany}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #92400e; font-weight: 600;">Client Contact:</td>
          <td style="padding: 6px 0; color: #451a03;">${meeting.leadName} (${(meeting.leadEmail || 'client')})</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #92400e; font-weight: 600;">Scheduled Time:</td>
          <td style="padding: 6px 0; color: #b45309; font-weight: bold; font-family: monospace;">${meeting.time} - ${meetingEnd(meeting)}</td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #92400e; font-weight: 600;">Meeting Mode:</td>
          <td style="padding: 6px 0; color: #451a03;">${meeting.meetingType}</td>
        </tr>
        ${
          meeting.googleMeetUrl
            ? `
        <tr>
          <td style="padding: 6px 0; color: #92400e; font-weight: 600;">Google Meet:</td>
          <td style="padding: 6px 0;"><a href="${meeting.googleMeetUrl}" style="color: #0284c7; font-weight: bold; text-decoration: underline;">Join Video Conference</a></td>
        </tr>`
            : ''
        }
      </table>
    </div>

    <div style="text-align: center; margin-top: 24px;">
      <a href="${meeting.googleMeetUrl || '#'}" style="display: inline-block; background: #0878F9; color: #ffffff; text-decoration: none; padding: 10px 24px; border-radius: 8px; font-weight: bold; font-size: 13px;">
        Join Meeting Room Now &rarr;
      </a>
    </div>
  </div>

  <div style="background: #f1f5f9; padding: 12px 24px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0;">
    Automated cron alert dispatched via Firebase Cloud Functions · Sarvopaya Sales OS
  </div>
</div>
    `.trim();

    const queueItem: EmailNotificationItem = {
      id: `email-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      recipientEmail: user.email,
      recipientName: user.name,
      recipientUserId: user.id,
      subject,
      htmlBody,
      textBody,
      triggerType: 'MEETING_APPROACHING',
      entityId: meeting.id,
      entityName: meeting.title,
      status: 'SENT',
      sentAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const currentQueue = this.getQueue();
    this.saveQueue([queueItem, ...currentQueue]);
    return queueItem;
  }

  /**
   * Automated Daily Morning Schedule & Activity Brief (Shared to User Email)
   * Dispatches comprehensive today's briefing: scheduled meetings, due follow-ups, urgent leads, and pipeline goals.
   */
  static triggerMorningDailyBrief(
    user: User,
    todayMeetings: Meeting[],
    todayFollowUps: FollowUp[],
    urgentLeads: Lead[],
    appUrl: string = window.location.origin
  ): EmailNotificationItem {
    const today = new Date();
    const dateFormatted = today.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });

    const subject = `🌅 [Morning Brief] Today's Schedule & Action Items (${todayMeetings.length} Meetings · ${todayFollowUps.length} Follow-ups) - ${dateFormatted}`;

    const textBody = `
Good Morning ${user.name},

Here is your automated Morning Daily Activity Brief for ${dateFormatted}:

📅 MEETINGS TODAY (${todayMeetings.length}):
${
  todayMeetings.length === 0
    ? 'No meetings scheduled for today.'
    : todayMeetings
        .map(
          (m, idx) =>
            `${idx + 1}. ${m.time} - ${m.title} (${m.leadCompany}) [${m.meetingType}] Link: ${m.googleMeetUrl || 'N/A'}`
        )
        .join('\n')
}

⏰ FOLLOW-UPS DUE TODAY (${todayFollowUps.length}):
${
  todayFollowUps.length === 0
    ? 'No pending follow-ups due today.'
    : todayFollowUps
        .map(
          (f, idx) =>
            `${idx + 1}. [${f.dueTime}] ${f.action}: ${f.leadCompany} (${f.leadName} - ${(f.leadPhone || '—')}) Note: ${f.notes}`
        )
        .join('\n')
}

⚡ HIGH PRIORITY / URGENT LEADS (${urgentLeads.length}):
${
  urgentLeads.length === 0
    ? 'No urgent leads require immediate triage.'
    : urgentLeads
        .slice(0, 5)
        .map((l, idx) => `${idx + 1}. ${l.company} (${l.name}) - ${formatCurrency(l.dealValue, l.currency)} [${l.stage}]`)
        .join('\n')
}

Open Sarvopaya CRM Workspace:
${appUrl}
    `.trim();

    const htmlBody = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 620px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 14px; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);">
  <!-- Header -->
  <div style="background: #0F1115; padding: 24px; border-bottom: 3px solid #0878F9;">
    <div style="display: flex; align-items: center; justify-content: space-between;">
      <div>
        <span style="color: #ffffff; font-weight: 900; font-size: 20px; letter-spacing: 0.05em;">SARVOPAYA</span>
        <div style="color: #94a3b8; font-size: 11px; margin-top: 2px;">Automated Daily Morning Brief</div>
      </div>
      <div style="text-align: right;">
        <span style="color: #ffffff; font-size: 11px; background: rgba(8, 120, 249, 0.25); border: 1px solid #0878F9; padding: 4px 10px; border-radius: 6px; font-weight: bold;">
          ${dateFormatted}
        </span>
      </div>
    </div>
  </div>

  <div style="padding: 24px 24px 12px; color: #1e293b;">
    <h2 style="margin: 0 0 6px; font-size: 19px; color: #0f172a; font-weight: 800;">
      Good Morning, ${user.name.split(' ')[0]} 👋
    </h2>
    <p style="margin: 0 0 20px; font-size: 13px; color: #64748b; line-height: 1.5;">
      Here is your curated executive agenda for today. Complete your high-impact customer interactions to keep deals moving through the pipeline.
    </p>

    <!-- Top KPI Highlights -->
    <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px;">
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; text-align: center;">
        <div style="font-size: 11px; font-weight: bold; color: #64748b; text-transform: uppercase;">Meetings Today</div>
        <div style="font-size: 22px; font-weight: 900; color: #7c3aed; margin-top: 4px;">${todayMeetings.length}</div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; text-align: center;">
        <div style="font-size: 11px; font-weight: bold; color: #64748b; text-transform: uppercase;">Due Follow-ups</div>
        <div style="font-size: 22px; font-weight: 900; color: #d97706; margin-top: 4px;">${todayFollowUps.length}</div>
      </div>
      <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 12px; text-align: center;">
        <div style="font-size: 11px; font-weight: bold; color: #64748b; text-transform: uppercase;">Urgent Leads</div>
        <div style="font-size: 22px; font-weight: 900; color: #dc2626; margin-top: 4px;">${urgentLeads.length}</div>
      </div>
    </div>

    <!-- Section 1: Today's Scheduled Meetings -->
    <div style="margin-bottom: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
        <span style="font-size: 13px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.05em;">
          📅 1. Scheduled Meetings & Demos
        </span>
        <span style="font-size: 11px; color: #64748b; font-weight: bold;">${todayMeetings.length} on calendar</span>
      </div>

      ${
        todayMeetings.length === 0
          ? '<p style="font-size: 12px; color: #94a3b8; font-style: italic; margin: 8px 0;">No client meetings scheduled today. Great time for prospecting!</p>'
          : todayMeetings
              .map(
                (m) => `
        <div style="background: #fbfbfe; border: 1px solid #ede9fe; border-left: 4px solid #7c3aed; border-radius: 8px; padding: 12px 14px; margin-bottom: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: baseline;">
            <strong style="font-size: 13px; color: #1e1b4b;">${m.title}</strong>
            <span style="font-size: 12px; font-weight: bold; color: #6d28d9; font-family: monospace;">${m.time}</span>
          </div>
          <div style="font-size: 12px; color: #475569; margin-top: 3px;">
            Client: <strong>${m.leadCompany}</strong> (${m.leadName || m.attendees?.join(', ') || 'Prospect'})
          </div>
          <div style="margin-top: 6px; font-size: 11px;">
            <span style="background: #ede9fe; color: #5b21b6; padding: 2px 6px; border-radius: 4px; font-weight: 600;">${m.meetingType}</span>
            ${
              m.googleMeetUrl
                ? `<a href="${m.googleMeetUrl}" style="color: #2563eb; font-weight: bold; margin-left: 8px; text-decoration: none;">Join Google Meet &rarr;</a>`
                : ''
            }
          </div>
        </div>`
              )
              .join('')
      }
    </div>

    <!-- Section 2: Due Follow-ups -->
    <div style="margin-bottom: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
        <span style="font-size: 13px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.05em;">
          ⏰ 2. Follow-ups Requiring Action
        </span>
        <span style="font-size: 11px; color: #64748b; font-weight: bold;">${todayFollowUps.length} pending</span>
      </div>

      ${
        todayFollowUps.length === 0
          ? '<p style="font-size: 12px; color: #94a3b8; font-style: italic; margin: 8px 0;">All follow-ups are up to date.</p>'
          : todayFollowUps
              .map(
                (f) => `
        <div style="background: #fffdf5; border: 1px solid #fef3c7; border-left: 4px solid #f59e0b; border-radius: 8px; padding: 12px 14px; margin-bottom: 8px;">
          <div style="display: flex; justify-content: space-between; align-items: baseline;">
            <strong style="font-size: 13px; color: #451a03;">${f.leadCompany}</strong>
            <span style="font-size: 11px; font-weight: bold; color: #b45309; font-family: monospace;">Due: ${f.dueTime}</span>
          </div>
          <div style="font-size: 12px; color: #78350f; margin-top: 3px;">
            Target: <strong>${f.leadName}</strong> &middot; <a href="tel:${(f.leadPhone || '—')}" style="color: #0284c7; text-decoration: none;">${(f.leadPhone || '—')}</a>
          </div>
          <div style="font-size: 11px; color: #92400e; margin-top: 4px; background: #fef3c7; padding: 4px 8px; border-radius: 4px;">
            <strong>Action:</strong> ${f.action} &mdash; <em>${f.notes || 'Routine check-in'}</em>
          </div>
        </div>`
              )
              .join('')
      }
    </div>

    <!-- Section 3: High Priority Leads Requiring Touchpoint -->
    ${
      urgentLeads.length > 0
        ? `
    <div style="margin-bottom: 24px;">
      <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px;">
        <span style="font-size: 13px; font-weight: 800; color: #dc2626; text-transform: uppercase; letter-spacing: 0.05em;">
          ⚡ 3. High-Priority Deals
        </span>
        <span style="font-size: 11px; color: #dc2626; font-weight: bold;">Priority: Urgent / High</span>
      </div>

      ${urgentLeads
        .slice(0, 4)
        .map(
          (l) => `
        <div style="background: #fef2f2; border: 1px solid #fee2e2; border-left: 4px solid #ef4444; border-radius: 8px; padding: 10px 14px; margin-bottom: 6px;">
          <div style="display: flex; justify-content: space-between; align-items: baseline;">
            <strong style="font-size: 12px; color: #991b1b;">${l.company}</strong>
            <span style="font-size: 12px; font-weight: 800; color: #b91c1c; font-family: monospace;">${formatCurrency(l.dealValue, l.currency)}</span>
          </div>
          <div style="font-size: 11px; color: #7f1d1d; margin-top: 2px;">
            Stage: <strong>${l.stage.replace(/_/g, ' ')}</strong> &middot; Next: ${l.nextAction || 'Outreach'}
          </div>
        </div>`
        )
        .join('')}
    </div>`
        : ''
    }

    <!-- Call to Action Button -->
    <div style="text-align: center; margin: 28px 0 16px;">
      <a href="${appUrl}" style="display: inline-block; background: #0F1115; color: #ffffff; text-decoration: none; padding: 12px 28px; border-radius: 10px; font-weight: 800; font-size: 13px; border: 1px solid #334155; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1);">
        Open Sarvopaya Command Center &rarr;
      </a>
    </div>
  </div>

  <!-- Footer -->
  <div style="background: #f8fafc; padding: 14px 24px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; line-height: 1.4;">
    Automated Morning Brief dispatched via Sarvopaya Cloud Functions to <strong>${user.email}</strong>.<br />
    To adjust notification schedule or recipient email, visit Settings &rarr; Cloud Integrations.
  </div>
</div>
    `.trim();

    const queueItem: EmailNotificationItem = {
      id: `email-brief-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      recipientEmail: user.email,
      recipientName: user.name,
      recipientUserId: user.id,
      subject,
      htmlBody,
      textBody,
      triggerType: 'MORNING_DAILY_BRIEF',
      entityId: `daily-${today.toISOString().split('T')[0]}`,
      entityName: `Morning Brief (${dateFormatted})`,
      status: 'SENT',
      sentAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const currentQueue = this.getQueue();
    this.saveQueue([queueItem, ...currentQueue]);
    return queueItem;
  }
}
