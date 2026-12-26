/**
 * Timezone & Format utilities for Sarvopaya CRM
 */

export const POPULAR_TIMEZONES = [
  { label: 'India Standard Time (IST)', value: 'Asia/Kolkata', country: 'India', offset: '+05:30' },
  { label: 'Eastern Time (US & Canada)', value: 'America/New_York', country: 'United States', offset: '-04:00' },
  { label: 'Central Time (US & Canada)', value: 'America/Chicago', country: 'United States', offset: '-05:00' },
  { label: 'Mountain Time (US & Canada)', value: 'America/Denver', country: 'United States', offset: '-06:00' },
  { label: 'Pacific Time (US & Canada)', value: 'America/Los_Angeles', country: 'United States', offset: '-07:00' },
  { label: 'London, UK (GMT/BST)', value: 'Europe/London', country: 'United Kingdom', offset: '+01:00' },
  { label: 'Central European Time (Paris/Berlin)', value: 'Europe/Paris', country: 'Europe', offset: '+02:00' },
  { label: 'Dubai / Gulf Standard Time (GST)', value: 'Asia/Dubai', country: 'UAE', offset: '+04:00' },
  { label: 'Singapore / Malaysia (SGT)', value: 'Asia/Singapore', country: 'Singapore', offset: '+08:00' },
  { label: 'Tokyo, Japan (JST)', value: 'Asia/Tokyo', country: 'Japan', offset: '+09:00' },
  { label: 'Sydney, Australia (AEST)', value: 'Australia/Sydney', country: 'Australia', offset: '+10:00' },
  { label: 'Toronto, Canada (EDT)', value: 'America/Toronto', country: 'Canada', offset: '-04:00' },
];

/**
 * Get current time in specified timezone formatted nicely
 */
export function getCurrentTimeInZone(timeZone: string = 'Asia/Kolkata'): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date());
  } catch {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}

/**
 * Checks whether it is standard business hours (09:00 - 18:00) in that timezone right now
 */
export function isBusinessHours(timeZone: string): { isWorkingHours: boolean; localHour: number } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hour: 'numeric',
      hourCycle: 'h23',
    }).formatToParts(new Date());
    const hourPart = parts.find((p) => p.type === 'hour');
    const hour = hourPart ? parseInt(hourPart.value, 10) : 12;
    return {
      isWorkingHours: hour >= 9 && hour < 18,
      localHour: hour,
    };
  } catch {
    return { isWorkingHours: true, localHour: 12 };
  }
}

/**
 * Format currency with Indian Rupee (INR) or USD
 */
export function formatCurrency(amount: number, currency: string = 'INR'): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '₹0';
  
  if (currency === 'INR') {
    // Indian numbering format (Lakhs, Crores)
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  }

  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency || 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Format date in clean readable format: e.g. "Sep 29, 2026"
 */
export function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    // A plain YYYY-MM-DD must be read as a LOCAL date (new Date('2026-09-29') is UTC midnight and can show the day before).
    const d = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(dateStr + 'T00:00:00') : new Date(dateStr);
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(d);
  } catch {
    return dateStr;
  }
}

/**
 * Relative time: e.g. "2 hours ago", "Yesterday"
 */
export function formatRelativeTime(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    const now = new Date();
    const past = new Date(dateStr);
    const diffSec = Math.floor((now.getTime() - past.getTime()) / 1000);

    if (diffSec < 60) return 'Just now';
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
    if (diffSec < 172800) return 'Yesterday';
    return formatDate(dateStr);
  } catch {
    return dateStr;
  }
}
