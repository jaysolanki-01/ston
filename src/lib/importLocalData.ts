import type { Activity, AuditLog, FollowUp, Lead, Meeting, Notification, PricingEntry, User } from '../types';
import {
  INITIAL_ACTIVITIES, INITIAL_AUDIT_LOGS, INITIAL_FOLLOW_UPS, INITIAL_LEADS, INITIAL_MEETINGS,
  INITIAL_NOTIFICATIONS, INITIAL_PRICING_HISTORY, INITIAL_USERS,
} from '../data/mockData';
import { sb } from './supabase';
import { SPECS, toRow, type Row, type TableSpec } from './supabaseSync';

/** One-time move of the old browser-only data (localStorage) into Supabase. */

export interface Snapshot {
  users: User[]; leads: Lead[]; followUps: FollowUp[]; meetings: Meeting[];
  activities: Activity[]; pricing: PricingEntry[]; notifications: Notification[]; auditLogs: AuditLog[];
}

const read = <T,>(key: string): T[] => {
  try { const v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
};

export const readSnapshot = (): Snapshot => ({
  users: read<User>('sarvopaya_users'),
  leads: read<Lead>('sarvopaya_leads'),
  followUps: read<FollowUp>('sarvopaya_followups'),
  meetings: read<Meeting>('sarvopaya_meetings'),
  activities: read<Activity>('sarvopaya_activities'),
  pricing: read<PricingEntry>('sarvopaya_pricing'),
  notifications: read<Notification>('sarvopaya_notifications'),
  auditLogs: read<AuditLog>('sarvopaya_audit_logs'),
});

const ids = (a: { id: string }[]) => new Set(a.map((x) => x.id));
const DEMO = {
  leads: ids(INITIAL_LEADS), followUps: ids(INITIAL_FOLLOW_UPS), meetings: ids(INITIAL_MEETINGS),
  activities: ids(INITIAL_ACTIVITIES), pricing: ids(INITIAL_PRICING_HISTORY),
  notifications: ids(INITIAL_NOTIFICATIONS), auditLogs: ids(INITIAL_AUDIT_LOGS),
};

export interface Counts { leads: number; followUps: number; meetings: number; activities: number; pricing: number; notifications: number; auditLogs: number; }
export interface Plan { counts: Counts; unmappedOwners: number; rows: { spec: TableSpec<any>; rows: Row[] }[] }

/**
 * Re-points every old user id (user-rahul, ...) to the matching Supabase account, matched by email.
 * Anything belonging to someone who has no Supabase account yet is assigned to the importing admin.
 */
export function buildPlan(snap: Snapshot, profiles: User[], importer: User, skipDemo: boolean): Plan {
  const byEmail = new Map(profiles.map((p) => [p.email.toLowerCase(), p]));
  const oldUsers = new Map<string, User>();
  [...INITIAL_USERS, ...snap.users].forEach((u) => oldUsers.set(u.id, u));
  let unmapped = 0;

  const who = (oldId: string | undefined): User => {
    if (oldId) {
      const direct = profiles.find((p) => p.id === oldId);
      if (direct) return direct;
      const email = oldUsers.get(oldId)?.email?.toLowerCase();
      const match = email ? byEmail.get(email) : undefined;
      if (match) return match;
    }
    unmapped += 1;
    return importer;
  };

  const keep = <T extends { id: string }>(list: T[], demo: Set<string>) => (skipDemo ? list.filter((x) => !demo.has(x.id)) : list);

  const leads = keep(snap.leads, DEMO.leads).map((l) => { const u = who(l.ownerId); return { ...l, ownerId: u.id, ownerName: u.name }; });
  const leadIds = new Set(leads.map((l) => l.id));
  const ofLead = <T extends { leadId: string }>(list: T[]) => list.filter((x) => leadIds.has(x.leadId));

  const followUps = ofLead(keep(snap.followUps, DEMO.followUps)).map((f) => { const u = who(f.userId); return { ...f, userId: u.id, userName: u.name }; });
  const meetings = ofLead(keep(snap.meetings, DEMO.meetings)).map((m) => { const u = who(m.userId); return { ...m, userId: u.id, userName: u.name }; });
  const activities = ofLead(keep(snap.activities, DEMO.activities)).map((a) => { const u = who(a.userId); return { ...a, userId: u.id, userName: u.name }; });
  const pricing = ofLead(keep(snap.pricing, DEMO.pricing)).map((p) => { const u = who(p.createdBy); return { ...p, createdBy: u.id, createdByName: u.name }; });
  const notifications = keep(snap.notifications, DEMO.notifications).map((n) => ({ ...n, userId: who(n.userId).id }));
  const auditLogs = keep(snap.auditLogs, DEMO.auditLogs).map((a) => { const u = who(a.userId); return { ...a, userId: u.id, userName: u.name }; });

  return {
    counts: { leads: leads.length, followUps: followUps.length, meetings: meetings.length, activities: activities.length, pricing: pricing.length, notifications: notifications.length, auditLogs: auditLogs.length },
    unmappedOwners: unmapped,
    rows: [
      { spec: SPECS.leads, rows: leads.map((x) => toRow(SPECS.leads, x)) },
      { spec: SPECS.pricing, rows: pricing.map((x) => toRow(SPECS.pricing, x)) },
      { spec: SPECS.followUps, rows: followUps.map((x) => toRow(SPECS.followUps, x)) },
      { spec: SPECS.meetings, rows: meetings.map((x) => toRow(SPECS.meetings, x)) },
      { spec: SPECS.activities, rows: activities.map((x) => toRow(SPECS.activities, x)) },
      { spec: SPECS.notifications, rows: notifications.map((x) => toRow(SPECS.notifications, x)) },
      { spec: SPECS.auditLogs, rows: auditLogs.map((x) => toRow(SPECS.auditLogs, x)) },
    ],
  };
}

/** Safe to run more than once: rows are matched by id, so nothing is duplicated. Leads go first (other tables follow them). */
export async function runImport(plan: Plan): Promise<void> {
  for (const { spec, rows } of plan.rows) {
    for (let i = 0; i < rows.length; i += 200) {
      const { error } = await sb()
        .from(spec.table)
        .upsert(rows.slice(i, i + 200), { onConflict: 'id', ignoreDuplicates: !!spec.appendOnly });
      if (error) throw new Error(`${spec.table}: ${error.message}`);
    }
  }
}
