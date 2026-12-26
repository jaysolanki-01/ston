/** Today's date as YYYY-MM-DD in the user's LOCAL timezone (toISOString() is UTC and drifts by hours). */
export function localDateStr(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function greeting(d: Date = new Date()): string {
  const h = d.getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Whole days between a YYYY-MM-DD date and today (positive = in the past). */
export function daysAgo(dateStr: string, today: string = localDateStr()): number {
  const a = new Date(dateStr + 'T00:00:00').getTime();
  const b = new Date(today + 'T00:00:00').getTime();
  return Math.round((b - a) / 86400000);
}

/** "14:30" -> "2:30 pm". Returns the input untouched when it is not HH:MM. */
export function formatTime12(t?: string): string {
  const m = /^(\d{1,2}):(\d{2})/.exec(t || '');
  if (!m) return t || '';
  const h = Number(m[1]);
  return `${h % 12 || 12}:${m[2]} ${h >= 12 ? 'pm' : 'am'}`;
}
