/**
 * Discord Webhook Notification Service
 * Sends instant, rich embedded notifications to Discord channels when:
 * 1. A lead status or pipeline stage changes (e.g. Qualified -> Demo Scheduled -> Won / Closed)
 * 2. A new lead is created or assigned
 * 3. A meeting is booked or completed
 */

import { Lead, PipelineStage } from '../types';
import { formatCurrency } from '../utils/timezone';

export const DEFAULT_DISCORD_WEBHOOK_URL =
  'https://discord.com/api/webhooks/1554463053993615441/2Icd0rMbN1rtHGPc7ucGZcshff4alhsCkr-gqoPtrK28P3LHzFImvNSBUQG1FuSpCqBO';

export interface DiscordWebhookConfig {
  webhookUrl: string;
  enabled: boolean;
  channelName?: string;
  notifyOnStageChange: boolean;
  notifyOnLeadCreation: boolean;
  notifyOnDealWon: boolean;
}

const STORAGE_KEY = 'sarvopaya_discord_config';
const LOG_STORAGE_KEY = 'sarvopaya_discord_dispatch_logs';

export interface DiscordDispatchLog {
  id: string;
  timestamp: string;
  event: string;
  leadCompany: string;
  oldStage?: string;
  newStage?: string;
  status: 'SENT' | 'FAILED' | 'SIMULATED';
  details?: string;
}

export class DiscordNotificationService {
  /**
   * Load Discord Webhook configuration from settings
   */
  static getConfig(): DiscordWebhookConfig {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return {
        webhookUrl: DEFAULT_DISCORD_WEBHOOK_URL,
        enabled: true,
        channelName: '#sales-leads-feed',
        notifyOnStageChange: true,
        notifyOnLeadCreation: true,
        notifyOnDealWon: true,
      };
    }
    try {
      const parsed = JSON.parse(saved);
      // If user hadn't provided a URL earlier, ensure default user-provided webhook is set
      if (!parsed.webhookUrl) {
        parsed.webhookUrl = DEFAULT_DISCORD_WEBHOOK_URL;
        parsed.enabled = true;
      }
      return parsed;
    } catch {
      return {
        webhookUrl: DEFAULT_DISCORD_WEBHOOK_URL,
        enabled: true,
        channelName: '#sales-leads-feed',
        notifyOnStageChange: true,
        notifyOnLeadCreation: true,
        notifyOnDealWon: true,
      };
    }
  }

  /**
   * Save Discord Webhook configuration
   */
  static saveConfig(config: DiscordWebhookConfig) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  }

  /**
   * Get past Discord dispatch logs
   */
  static getLogs(): DiscordDispatchLog[] {
    const saved = localStorage.getItem(LOG_STORAGE_KEY);
    if (!saved) return [];
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  }

  private static logDispatch(log: DiscordDispatchLog) {
    const logs = [log, ...this.getLogs()].slice(0, 50);
    localStorage.setItem(LOG_STORAGE_KEY, JSON.stringify(logs));
  }

  /**
   * Choose color depending on target stage
   */
  private static getStageColor(stage: PipelineStage): number {
    switch (stage) {
      case 'WON':
        return 0x10b981; // Vibrant Emerald Green (#10B981)
      case 'LOST':
        return 0xef4444; // Crimson Red (#EF4444)
      case 'NEGOTIATION':
        return 0xf59e0b; // Amber (#F59E0B)
      case 'PROPOSAL_SENT':
        return 0x8b5cf6; // Violet (#8B5CF6)
      case 'MEETING_SCHEDULED':
      case 'CONTACTED':
        return 0x3b82f6; // Blue (#3B82F6)
      case 'QUALIFIED':
        return 0x06b6d4; // Cyan (#06B6D4)
      default:
        return 0x64748b; // Slate (#64748B)
    }
  }

  /**
   * Human readable stage labels
   */
  private static formatStageName(stage: string): string {
    return stage
      .replace(/_/g, ' ')
      .toLowerCase()
      .replace(/\b\w/g, (c) => c.toUpperCase());
  }

  /**
   * Dispatches a rich Discord embed to the configured webhook.
   * Tries local server route first (/api/discord-notify) to bypass browser CORS,
   * with fallback to direct fetch.
   */
  static async sendDiscordPayload(payload: Record<string, unknown>, webhookUrlOverride?: string): Promise<boolean> {
    const config = this.getConfig();
    const webhookUrl = webhookUrlOverride || config.webhookUrl;

    if (!webhookUrl) {
      return false;
    }

    const fullPayload = {
      username: 'Sarvopaya Sales OS',
      avatar_url: 'https://raw.githubusercontent.com/shadcn-ui/ui/main/apps/www/public/apple-touch-icon.png',
      ...payload,
    };

    // 1. Try server proxy route first (completely immune to browser CORS)
    try {
      const proxyRes = await fetch('/api/discord-notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          webhookUrl,
          payload: fullPayload,
        }),
      });

      if (proxyRes.ok) {
        return true;
      }
    } catch {
      // Fall through to direct fetch
    }

    // 2. Direct fetch fallback
    try {
      const response = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(fullPayload),
      });

      return response.ok;
    } catch (err) {
      console.warn('Discord webhook direct dispatch note:', err);
      return false;
    }
  }

  /**
   * Triggered when a Lead Stage is updated / changed
   */
  static async notifyStageChange(
    lead: Lead,
    oldStage: PipelineStage,
    newStage: PipelineStage,
    changedByUser: { name: string; email?: string }
  ) {
    const config = this.getConfig();
    const oldLabel = this.formatStageName(oldStage);
    const newLabel = this.formatStageName(newStage);
    const color = this.getStageColor(newStage);

    const isDealWon = newStage === 'WON';
    const isDealLost = newStage === 'LOST';

    let titleEmoji = '⚡ Lead Status Changed';
    if (isDealWon) titleEmoji = '🎉 🏆 DEAL CLOSED WON!';
    if (isDealLost) titleEmoji = '❌ Lead Closed Lost';

    const embed = {
      title: `${titleEmoji} — ${lead.company}`,
      description: `**${lead.company}** status was updated from **\`${oldLabel}\`** ➔ **\`${newLabel}\`**`,
      color,
      fields: [
        {
          name: '👤 Client Contact',
          value: `${lead.name} (${lead.email || 'No email'})`,
          inline: true,
        },
        {
          name: '💰 Deal Value',
          value: `**${formatCurrency(lead.dealValue, lead.currency)}**`,
          inline: true,
        },
        {
          name: '📍 Region & Timezone',
          value: `${lead.city || 'India'}, ${lead.country || 'IN'} (${lead.timezone || 'Asia/Kolkata'})`,
          inline: true,
        },
        {
          name: '👔 Sales Executive / Owner',
          value: lead.ownerName || 'Unassigned',
          inline: true,
        },
        {
          name: '✍️ Updated By',
          value: changedByUser.name,
          inline: true,
        },
        {
          name: '🕒 Stage Transition',
          value: `\`${oldLabel}\` ➡️ **\`${newLabel}\`**`,
          inline: true,
        },
      ],
      footer: {
        text: 'Sarvopaya Sales CRM · Automated Pipeline Dispatch',
      },
      timestamp: new Date().toISOString(),
    };

    const payload = {
      content: isDealWon
        ? `🔥 **HIGH PRIORITY WIN:** Deal closed with **${lead.company}** for **${formatCurrency(lead.dealValue, lead.currency)}**!`
        : `📢 **Lead Update:** **${lead.company}** moved to **${newLabel}** by **${changedByUser.name}**`,
      embeds: [embed],
    };

    let sent = false;
    if (config.enabled && config.webhookUrl) {
      sent = await this.sendDiscordPayload(payload);
    }

    this.logDispatch({
      id: `disc-${Date.now()}`,
      timestamp: new Date().toISOString(),
      event: isDealWon ? 'Deal Won' : 'Stage Changed',
      leadCompany: lead.company,
      oldStage: oldLabel,
      newStage: newLabel,
      status: config.enabled && config.webhookUrl ? (sent ? 'SENT' : 'SIMULATED') : 'SIMULATED',
      details: `Moved to ${newLabel} by ${changedByUser.name}. Deal value: ${formatCurrency(lead.dealValue, lead.currency)}`,
    });

    return { sent, payload };
  }

  /**
   * Test sending a sample notification to verify webhook connectivity
   */
  static async sendTestNotification(webhookUrlOverride?: string): Promise<{ success: boolean; message: string }> {
    const config = this.getConfig();
    const targetUrl = webhookUrlOverride || config.webhookUrl;

    if (!targetUrl) {
      return {
        success: false,
        message: 'Please paste your Discord Webhook URL first.',
      };
    }

    const testPayload = {
      username: 'Sarvopaya Sales OS',
      content: '🟢 **Sarvopaya CRM Discord Integration Active!**\nReal-time notifications for pipeline stage movements, meetings, and closed deals are connected.',
      embeds: [
        {
          title: '⚡ Test Lead Status Notification: Acme Global Corp',
          description: 'This is a test notification confirming your Discord webhook channel is properly receiving pipeline updates.',
          color: 0x8b5cf6, // Violet
          fields: [
            { name: 'Lead Status', value: '`Demo Scheduled` ➡️ **`Negotiation & Commercials`**', inline: true },
            { name: 'Sample Deal Value', value: '₹12,50,000 (INR)', inline: true },
            { name: 'Account Exec', value: 'Rahul Sharma', inline: true },
          ],
          footer: { text: 'Sarvopaya Sales CRM · Webhook Verification' },
          timestamp: new Date().toISOString(),
        },
      ],
    };

    const sent = await this.sendDiscordPayload(testPayload, targetUrl);

    if (sent) {
      this.logDispatch({
        id: `disc-test-${Date.now()}`,
        timestamp: new Date().toISOString(),
        event: 'Webhook Test',
        leadCompany: 'Acme Global Corp (Test)',
        oldStage: 'Demo Scheduled',
        newStage: 'Negotiation',
        status: 'SENT',
        details: 'Test notification sent to Discord successfully.',
      });
      return { success: true, message: 'Test notification successfully posted to your Discord channel!' };
    } else {
      return {
        success: false,
        message: 'Failed to post to Discord. Please verify the Webhook URL or network connectivity.',
      };
    }
  }
}
