import { useEffect, useRef } from 'react';
import { isSupabaseEnabled, sb } from './supabase';
import type { Lead, FollowUp, Meeting, Activity, Notification, AuditLog, PricingEntry } from '../types';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const asUuid = (v: unknown): string | null => (typeof v === 'string' && UUID.test(v) ? v : null);

export interface TableSpec<T> {
  table: string;
  /** user that owns the row (drives Row Level Security) */
  ownerOf: (item: T) => string | null | undefined;
  /** lead the row belongs to, when relevant to access rules */
  leadOf?: (item: T) => string | null | undefined;
  /** rows are never edited after creation (audit log): insert-only, so no update rights are needed */
  appendOnly?: boolean;
}

/** Table definitions shared by live sync and the one-time browser-data import. */
export const SPECS = {
  leads: { table: 'leads', ownerOf: (l: Lead) => l.ownerId } as TableSpec<Lead>,
  followUps: { table: 'follow_ups', ownerOf: (f: FollowUp) => f.userId, leadOf: (f: FollowUp) => f.leadId } as TableSpec<FollowUp>,
  meetings: { table: 'meetings', ownerOf: (m: Meeting) => m.userId, leadOf: (m: Meeting) => m.leadId } as TableSpec<Meeting>,
  activities: { table: 'activities', ownerOf: (a: Activity) => a.userId, leadOf: (a: Activity) => a.leadId } as TableSpec<Activity>,
  notifications: { table: 'notifications', ownerOf: (n: Notification) => n.userId } as TableSpec<Notification>,
  auditLogs: { table: 'audit_logs', ownerOf: (a: AuditLog) => a.userId, appendOnly: true } as TableSpec<AuditLog>,
  pricing: { table: 'pricing_history', ownerOf: () => null, leadOf: (p: PricingEntry) => p.leadId } as TableSpec<PricingEntry>,
};

export type Row = { id: string; owner_id: string | null; lead_id: string | null; data: any };

export const toRow = <T extends { id: string }>(spec: TableSpec<T>, item: T): Row => ({
  id: item.id,
  owner_id: asUuid(spec.ownerOf(item)),
  lead_id: spec.leadOf?.(item) ?? null,
  data: item,
});

const PAGE = 1000;

export async function fetchAll<T>(table: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb()
      .from(table)
      .select('data')
      .order('updated_at', { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    out.push(...(data ?? []).map((r: any) => r.data as T));
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/**
 * Two-way sync of one React state array with one Supabase table.
 *  - loads the table when `enabled` turns true (user signed in)
 *  - pushes only what changed (added / edited / removed) after every state update
 *  - applies realtime changes made by other users
 * The CRM actions stay unchanged: they keep calling setState and this hook mirrors it.
 */
export function useSupabaseSync<T extends { id: string }>(
  spec: TableSpec<T>,
  items: T[],
  setItems: React.Dispatch<React.SetStateAction<T[]>>,
  enabled: boolean,
  onReady?: () => void
) {
  const specRef = useRef(spec);
  specRef.current = spec;
  const baseline = useRef(new Map<string, string>()); // id -> JSON as last known on the server
  const loaded = useRef(false);
  const queue = useRef<Promise<void>>(Promise.resolve());

  // Load + realtime
  useEffect(() => {
    if (!isSupabaseEnabled) return; // local mode: the app keeps using localStorage
    if (!enabled) {
      loaded.current = false;
      baseline.current.clear();
      setItems([]);
      return;
    }
    let cancelled = false;
    const table = specRef.current.table;

    (async () => {
      try {
        const rows = await fetchAll<T>(table);
        if (cancelled) return;
        baseline.current = new Map(rows.map((r) => [r.id, JSON.stringify(r)]));
        loaded.current = true;
        setItems(rows);
      } catch (e) {
        console.error(`[sync] could not load ${table}`, e);
      } finally {
        if (!cancelled) onReady?.();
      }
    })();

    const channel = sb()
      .channel(`rt-${table}`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, (payload: any) => {
        if (payload.eventType === 'DELETE') {
          const id = payload.old?.id as string | undefined;
          if (!id) return;
          baseline.current.delete(id);
          setItems((prev) => prev.filter((x) => x.id !== id));
          return;
        }
        const item = payload.new?.data as T | undefined;
        if (!item) return;
        const json = JSON.stringify(item);
        if (baseline.current.get(item.id) === json) return; // echo of our own write
        baseline.current.set(item.id, json);
        setItems((prev) => {
          const i = prev.findIndex((x) => x.id === item.id);
          if (i === -1) return [item, ...prev];
          const next = prev.slice();
          next[i] = item;
          return next;
        });
      })
      .subscribe();

    return () => {
      cancelled = true;
      void sb().removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);

  // Push local changes
  useEffect(() => {
    if (!isSupabaseEnabled || !enabled || !loaded.current) return;
    const s = specRef.current;
    const upserts: Row[] = [];
    const seen = new Set<string>();
    const sent = new Map<string, string>();
    for (const item of items) {
      seen.add(item.id);
      const json = JSON.stringify(item);
      if (baseline.current.get(item.id) !== json) {
        upserts.push(toRow(s, item));
        sent.set(item.id, json);
      }
    }
    const removed = [...baseline.current.keys()].filter((id) => !seen.has(id));
    if (!upserts.length && !removed.length) return;

    // Optimistically mark as sent so rapid re-renders don't double-push; roll back on failure.
    const previous = new Map<string, string | undefined>();
    sent.forEach((json, id) => { previous.set(id, baseline.current.get(id)); baseline.current.set(id, json); });
    const removedPrev = new Map(removed.map((id) => [id, baseline.current.get(id)]));
    removed.forEach((id) => baseline.current.delete(id));

    queue.current = queue.current.then(async () => {
      try {
        if (upserts.length) {
          const { error } = await sb().from(s.table).upsert(upserts, { onConflict: 'id', ignoreDuplicates: !!s.appendOnly });
          if (error) throw error;
        }
        if (removed.length && !s.appendOnly) {
          const { error } = await sb().from(s.table).delete().in('id', removed);
          if (error) throw error;
        }
      } catch (e) {
        console.error(`[sync] could not save ${s.table}`, e);
        previous.forEach((v, id) => (v === undefined ? baseline.current.delete(id) : baseline.current.set(id, v)));
        removedPrev.forEach((v, id) => v !== undefined && baseline.current.set(id, v));
        window.dispatchEvent(new CustomEvent('ston-sync-error', { detail: { table: s.table, error: String((e as any)?.message ?? e) } }));
      }
    });
  }, [items, enabled]);
}
