import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  ArrowRight,
  Calendar,
  Clock,
  CornerDownLeft,
  Plus,
  Search,
  SearchX,
  Video,
  X,
} from 'lucide-react';
import { FollowUp, Lead, Meeting, User } from '../../types';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { formatTime12, localDateStr } from '../../utils/dates';
import { stageMeta } from '../../utils/stages';
import { UserAvatar } from './UserAvatar';

export interface SearchPage { id: string; label: string; icon: LucideIcon }

type SearchScope = 'all' | 'leads' | 'followups' | 'meetings' | 'team';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  leads: Lead[];
  followUps?: FollowUp[];
  meetings?: Meeting[];
  teamMembers?: User[];
  isAdmin?: boolean;
  onSelectLead: (leadId: string) => void;
  onOpenAddLead: () => void;
  /** Pages the user can jump to by typing their name */
  pages?: SearchPage[];
  onNavigate?: (view: string) => void;
}

type FieldDef<T> = {
  key: string;
  label: string;
  weight: number;
  isPhone?: boolean;
  hideVia?: boolean;
  value: (item: T) => string | undefined;
};

const LEAD_FIELDS: FieldDef<Lead>[] = [
  { key: 'company', label: 'Company', weight: 100, hideVia: true, value: (l) => l.company },
  { key: 'name', label: 'Contact', weight: 80, hideVia: true, value: (l) => l.name },
  { key: 'contactPerson', label: 'Contact', weight: 75, value: (l) => l.contactPerson },
  { key: 'phone', label: 'Phone', weight: 70, isPhone: true, value: (l) => l.phone },
  { key: 'whatsapp', label: 'WhatsApp', weight: 65, isPhone: true, value: (l) => l.whatsapp },
  { key: 'email', label: 'Email', weight: 60, value: (l) => l.email },
  { key: 'city', label: 'City', weight: 50, value: (l) => l.city },
  { key: 'ownerName', label: 'Owner', weight: 40, value: (l) => l.ownerName },
  { key: 'industry', label: 'Industry', weight: 30, value: (l) => l.industry },
  { key: 'requirement', label: 'Requirement', weight: 20, value: (l) => l.requirement },
];

const FOLLOWUP_FIELDS: FieldDef<FollowUp>[] = [
  { key: 'leadCompany', label: 'Company', weight: 95, hideVia: true, value: (f) => f.leadCompany },
  { key: 'action', label: 'Action', weight: 85, hideVia: true, value: (f) => f.action },
  { key: 'leadName', label: 'Contact', weight: 75, hideVia: true, value: (f) => f.leadName },
  { key: 'notes', label: 'Notes', weight: 60, value: (f) => f.notes },
  { key: 'leadPhone', label: 'Phone', weight: 55, isPhone: true, value: (f) => f.leadPhone },
  { key: 'userName', label: 'Owner', weight: 45, value: (f) => f.userName },
  { key: 'dueDate', label: 'Due date', weight: 35, value: (f) => f.dueDate },
  { key: 'status', label: 'Status', weight: 25, value: (f) => f.status },
];

const MEETING_FIELDS: FieldDef<Meeting>[] = [
  { key: 'title', label: 'Title', weight: 100, hideVia: true, value: (m) => m.title },
  { key: 'leadCompany', label: 'Company', weight: 90, hideVia: true, value: (m) => m.leadCompany },
  { key: 'leadName', label: 'Contact', weight: 75, value: (m) => m.leadName },
  { key: 'meetingType', label: 'Type', weight: 55, value: (m) => m.meetingType },
  { key: 'leadEmail', label: 'Email', weight: 50, value: (m) => m.leadEmail },
  { key: 'location', label: 'Location', weight: 45, value: (m) => m.location },
  { key: 'notes', label: 'Notes', weight: 40, value: (m) => m.notes },
  { key: 'summary', label: 'Summary', weight: 35, value: (m) => m.summary },
  { key: 'userName', label: 'Host', weight: 35, value: (m) => m.userName },
  { key: 'date', label: 'Date', weight: 30, value: (m) => m.date },
];

const TEAM_FIELDS: FieldDef<User>[] = [
  { key: 'name', label: 'Name', weight: 100, hideVia: true, value: (u) => u.name },
  { key: 'email', label: 'Email', weight: 80, hideVia: true, value: (u) => u.email },
  { key: 'title', label: 'Title', weight: 65, hideVia: true, value: (u) => u.title },
  { key: 'phone', label: 'Phone', weight: 60, isPhone: true, value: (u) => u.phone },
  { key: 'username', label: 'Username', weight: 55, value: (u) => u.username },
  { key: 'role', label: 'Role', weight: 40, value: (u) => (u.role === 'ADMIN' ? 'Admin Administrator' : 'Sales Executive Rep') },
];

const digits = (s: string) => s.replace(/\D/g, '');

interface MatchResult<T> {
  item: T;
  score: number;
  via?: { label: string; text: string };
}

function rankItems<T>(items: T[], fields: FieldDef<T>[], raw: string): MatchResult<T>[] {
  const q = raw.toLowerCase().trim();
  if (!q) return [];
  const qDigits = digits(q);
  const hits: MatchResult<T>[] = [];
  for (const item of items) {
    let best = 0;
    let via: { label: string; text: string } | undefined;
    for (const f of fields) {
      const v = f.value(item);
      if (!v) continue;
      const lv = v.toLowerCase();
      let s = 0;
      if (f.isPhone) {
        if (qDigits.length >= 3 && digits(v).includes(qDigits)) s = f.weight;
      } else if (lv === q) {
        s = f.weight + 40;
      } else if (lv.startsWith(q)) {
        s = f.weight + 25;
      } else if (lv.split(/[\s,.-]+/).some((w) => w.startsWith(q))) {
        s = f.weight + 12;
      } else if (lv.includes(q)) {
        s = f.weight;
      }
      if (s > best) {
        best = s;
        via = f.hideVia ? undefined : { label: f.label, text: v };
      }
    }
    if (best > 0) hits.push({ item, score: best, via });
  }
  return hits;
}

/** Wraps the matching part of a string in <mark>. */
const Highlight: React.FC<{ text: string; query: string }> = ({ text, query }) => {
  const q = query.trim();
  const i = q ? text.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-brand-light text-brand rounded-sm px-0.5 -mx-0.5">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
};

type Row =
  | { kind: 'lead'; id: string; hit: MatchResult<Lead> }
  | { kind: 'followup'; id: string; hit: MatchResult<FollowUp> }
  | { kind: 'meeting'; id: string; hit: MatchResult<Meeting> }
  | { kind: 'team'; id: string; hit: MatchResult<User> }
  | { kind: 'page'; id: string; page: SearchPage }
  | { kind: 'create'; id: string };

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  leads,
  followUps = [],
  meetings = [],
  teamMembers = [],
  isAdmin = false,
  onSelectLead,
  onOpenAddLead,
  pages = [],
  onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SearchScope>('all');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const opener = useRef<Element | null>(null);
  const uid = useId();
  const listId = `${uid}-list`;

  const todayStr = localDateStr();

  // Non-admins only search active colleagues (never pending or inactive accounts).
  const visibleTeam = useMemo(
    () => (isAdmin ? teamMembers : teamMembers.filter((u) => u.status === 'ACTIVE')),
    [teamMembers, isAdmin]
  );

  // The query is kept after closing (e.g. after opening a result) and only cleared with the ✕ button.
  // On reopen the text is selected so typing replaces it.
  useEffect(() => {
    if (!isOpen) return;
    opener.current = document.activeElement;
    const t = setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select(); }, 30);
    return () => {
      clearTimeout(t);
      (opener.current as HTMLElement | null)?.focus?.();
    };
  }, [isOpen]);

  const q = query.trim();

  const matches = useMemo(() => {
    if (!q) {
      return {
        leads: [] as MatchResult<Lead>[],
        followUps: [] as MatchResult<FollowUp>[],
        meetings: [] as MatchResult<Meeting>[],
        team: [] as MatchResult<User>[],
        pages: [] as SearchPage[],
      };
    }

    const lHits = rankItems(leads, LEAD_FIELDS, q)
      .sort((a, b) => b.score - a.score || (b.item.updatedAt || '').localeCompare(a.item.updatedAt || ''));

    const fuHits = rankItems(followUps, FOLLOWUP_FIELDS, q)
      .sort((a, b) => {
        const aOpen = a.item.status === 'PENDING' || a.item.status === 'OVERDUE' ? 0 : 1;
        const bOpen = b.item.status === 'PENDING' || b.item.status === 'OVERDUE' ? 0 : 1;
        return aOpen - bOpen || b.score - a.score || (a.item.dueDate || '9999').localeCompare(b.item.dueDate || '9999');
      });

    const mHits = rankItems(meetings, MEETING_FIELDS, q)
      .sort((a, b) => {
        const aOpen = a.item.status === 'Scheduled' || a.item.status === 'Rescheduled' ? 0 : 1;
        const bOpen = b.item.status === 'Scheduled' || b.item.status === 'Rescheduled' ? 0 : 1;
        return aOpen - bOpen || b.score - a.score || (a.item.date || '9999').localeCompare(b.item.date || '9999');
      });

    const tHits = rankItems(visibleTeam, TEAM_FIELDS, q)
      .sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name));

    const lq = q.toLowerCase();
    const pHits = pages.filter((p) => p.label.toLowerCase().includes(lq)).slice(0, 3);

    return { leads: lHits, followUps: fuHits, meetings: mHits, team: tHits, pages: pHits };
  }, [leads, followUps, meetings, visibleTeam, pages, q]);

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    if (!q) {
      [...leads]
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
        .slice(0, 5)
        .forEach((l) => out.push({ kind: 'lead', id: `l-${l.id}`, hit: { item: l, score: 0 } }));
      return out;
    }

    const limit = (nAll: number) => (scope === 'all' ? nAll : 12);

    if (scope === 'all' || scope === 'leads') {
      matches.leads.slice(0, limit(6)).forEach((h) => out.push({ kind: 'lead', id: `l-${h.item.id}`, hit: h }));
    }
    if (scope === 'all' || scope === 'followups') {
      matches.followUps.slice(0, limit(5)).forEach((h) => out.push({ kind: 'followup', id: `f-${h.item.id}`, hit: h }));
    }
    if (scope === 'all' || scope === 'meetings') {
      matches.meetings.slice(0, limit(5)).forEach((h) => out.push({ kind: 'meeting', id: `m-${h.item.id}`, hit: h }));
    }
    if (scope === 'all' || scope === 'team') {
      matches.team.slice(0, limit(4)).forEach((h) => out.push({ kind: 'team', id: `t-${h.item.id}`, hit: h }));
    }
    if (scope === 'all') {
      matches.pages.forEach((p) => out.push({ kind: 'page', id: `p-${p.id}`, page: p }));
    }
    return out;
  }, [leads, matches, q, scope]);

  const leadRows = rows.filter((r): r is Extract<Row, { kind: 'lead' }> => r.kind === 'lead');
  const followUpRows = rows.filter((r): r is Extract<Row, { kind: 'followup' }> => r.kind === 'followup');
  const meetingRows = rows.filter((r): r is Extract<Row, { kind: 'meeting' }> => r.kind === 'meeting');
  const teamRows = rows.filter((r): r is Extract<Row, { kind: 'team' }> => r.kind === 'team');
  const pageRows = rows.filter((r): r is Extract<Row, { kind: 'page' }> => r.kind === 'page');

  const totalMatches = matches.leads.length + matches.followUps.length + matches.meetings.length + matches.team.length + matches.pages.length;
  const noMatches = q !== '' && rows.length === 0;
  // The "create" action is the last selectable row when nothing matched, so Enter works there too
  const selectable: Row[] = noMatches ? [{ kind: 'create', id: 'create' }] : rows;

  useEffect(() => { setActive(0); }, [q, scope, isOpen]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (row: Row | undefined) => {
    if (!row) return;
    onClose();
    if (row.kind === 'lead') {
      onSelectLead(row.hit.item.id);
    } else if (row.kind === 'followup') {
      const f = row.hit.item;
      if (f.leadId && leads.some((l) => l.id === f.leadId)) onSelectLead(f.leadId);
      else onNavigate?.('followups');
    } else if (row.kind === 'meeting') {
      const m = row.hit.item;
      if (m.leadId && leads.some((l) => l.id === m.leadId)) onSelectLead(m.leadId);
      else onNavigate?.('meetings');
    } else if (row.kind === 'team') {
      const u = row.hit.item;
      if (isAdmin) onNavigate?.('team');
      else if (u.email) window.open(`mailto:${u.email}`, '_self');
    } else if (row.kind === 'page') {
      onNavigate?.(row.page.id);
    } else {
      onOpenAddLead();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(i + 1, selectable.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && document.activeElement === inputRef.current) { e.preventDefault(); choose(selectable[active]); }
    else if (e.key === 'Tab' && dialogRef.current) {
      const f = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('input, button:not([disabled])'));
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  // Escape also works when focus is outside the dialog
  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const idx = (row: Row) => selectable.findIndex((r) => r.id === row.id);
  const optionId = (i: number) => `${uid}-opt-${i}`;

  const rowProps = (row: Row, i: number, isActive: boolean) => ({
    key: row.id,
    id: optionId(i),
    'data-row': i,
    role: 'option' as const,
    'aria-selected': isActive,
    onMouseMove: () => { if (!isActive) setActive(i); },
    onClick: () => choose(row),
    className: `flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer ${isActive ? 'bg-brand-light' : ''}`,
  });

  const leadRow = (row: Extract<Row, { kind: 'lead' }>) => {
    const { item: lead, via } = row.hit;
    const i = idx(row);
    const isActive = i === active;
    const stage = stageMeta(lead.stage);
    return (
      <li {...rowProps(row, i, isActive)}>
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold shrink-0 ${isActive ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700'}`} aria-hidden="true">
          {(lead.company || '?').charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink truncate"><Highlight text={lead.company} query={q} /></span>
          <span className="block text-xs text-slate-600 truncate">
            <Highlight text={lead.name} query={q} />
            {lead.city && <> · {lead.city}</>}
          </span>
          {via && (
            <span className="block text-xs text-brand truncate">
              {via.label}: <Highlight text={via.text} query={q} />
            </span>
          )}
        </span>
        <span className="text-right shrink-0">
          <span className="block text-sm font-semibold tabular-nums text-ink">{formatCurrency(lead.dealValue, lead.currency)}</span>
          <span className={`inline-flex items-center gap-1 text-xs font-medium rounded-full px-1.5 py-0.5 ${stage.tint}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${stage.dot}`} aria-hidden="true" />{stage.label}
          </span>
        </span>
      </li>
    );
  };

  const followUpRow = (row: Extract<Row, { kind: 'followup' }>) => {
    const { item: f, via } = row.hit;
    const i = idx(row);
    const isActive = i === active;
    const overdue = f.status === 'OVERDUE' || (f.status === 'PENDING' && !!f.dueDate && f.dueDate < todayStr);
    const badgeClass =
      f.status === 'COMPLETED' ? 'badge-green' : f.status === 'CANCELLED' ? 'badge-slate' : overdue ? 'badge-red' : 'badge-amber';
    const badgeLabel =
      f.status === 'COMPLETED' ? 'Completed' : f.status === 'CANCELLED' ? 'Cancelled' : overdue ? 'Overdue' : 'Pending';
    return (
      <li {...rowProps(row, i, isActive)}>
        <span
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            isActive ? 'bg-brand text-white' : overdue ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-600'
          }`}
          aria-hidden="true"
        >
          <Clock className="w-[18px] h-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink truncate">
            <Highlight text={f.action} query={q} /> · <Highlight text={f.leadCompany} query={q} />
          </span>
          <span className="block text-xs text-slate-600 truncate">
            <Highlight text={f.leadName} query={q} />
            {f.dueDate && (
              <> · {f.dueDate === todayStr ? 'Today' : formatDate(f.dueDate)}{f.dueTime ? `, ${formatTime12(f.dueTime)}` : ''}</>
            )}
            {f.userName && <> · {f.userName}</>}
          </span>
          {via && (
            <span className="block text-xs text-brand truncate">
              {via.label}: <Highlight text={via.text} query={q} />
            </span>
          )}
        </span>
        <span className={`badge shrink-0 ${badgeClass}`}>{badgeLabel}</span>
      </li>
    );
  };

  const meetingRow = (row: Extract<Row, { kind: 'meeting' }>) => {
    const { item: m, via } = row.hit;
    const i = idx(row);
    const isActive = i === active;
    const badgeClass =
      m.status === 'Completed' ? 'badge-green' : m.status === 'Cancelled' ? 'badge-slate' : m.status === 'Rescheduled' ? 'badge-amber' : 'badge-blue';
    const Icon = m.meetingType === 'Google Meet' ? Video : Calendar;
    return (
      <li {...rowProps(row, i, isActive)}>
        <span
          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
            isActive ? 'bg-brand text-white' : 'bg-violet-50 text-violet-600'
          }`}
          aria-hidden="true"
        >
          <Icon className="w-[18px] h-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink truncate"><Highlight text={m.title} query={q} /></span>
          <span className="block text-xs text-slate-600 truncate">
            <Highlight text={m.leadCompany} query={q} />
            {m.date && (
              <> · {m.date === todayStr ? 'Today' : formatDate(m.date)}{m.time ? `, ${formatTime12(m.time)}` : ''}</>
            )}
            {m.meetingType && <> · {m.meetingType}</>}
          </span>
          {via && (
            <span className="block text-xs text-brand truncate">
              {via.label}: <Highlight text={via.text} query={q} />
            </span>
          )}
        </span>
        <span className={`badge shrink-0 ${badgeClass}`}>{m.status}</span>
      </li>
    );
  };

  const teamRow = (row: Extract<Row, { kind: 'team' }>) => {
    const { item: u, via } = row.hit;
    const i = idx(row);
    const isActive = i === active;
    return (
      <li {...rowProps(row, i, isActive)}>
        <UserAvatar user={u} size="sm" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink truncate">
            <Highlight text={u.name} query={q} />
            {u.title && <span className="font-normal text-slate-600"> · <Highlight text={u.title} query={q} /></span>}
          </span>
          <span className="block text-xs text-slate-600 truncate">
            <Highlight text={u.email} query={q} />
            {u.phone && <> · {u.phone}</>}
          </span>
          {via && (
            <span className="block text-xs text-brand truncate">
              {via.label}: <Highlight text={via.text} query={q} />
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5 shrink-0">
          {u.status === 'PENDING_APPROVAL' && <span className="badge badge-amber">Pending</span>}
          {u.status === 'INACTIVE' && <span className="badge badge-slate">Inactive</span>}
          <span className={`badge ${u.role === 'ADMIN' ? 'badge-blue' : 'badge-slate'}`}>
            {u.role === 'ADMIN' ? 'Admin' : 'Sales rep'}
          </span>
        </span>
      </li>
    );
  };

  const pageRow = (row: Extract<Row, { kind: 'page' }>) => {
    const i = idx(row);
    const isActive = i === active;
    const Icon = row.page.icon;
    return (
      <li {...rowProps(row, i, isActive)}>
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700'}`} aria-hidden="true"><Icon className="w-[18px] h-[18px]" /></span>
        <span className="flex-1 text-sm font-semibold text-ink"><Highlight text={row.page.label} query={q} /></span>
        <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
      </li>
    );
  };

  const groupLabel = 'px-3 pt-2 pb-1 text-xs font-semibold text-slate-600';

  const scopeTabs: { id: SearchScope; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: totalMatches },
    { id: 'leads', label: 'Leads', count: matches.leads.length },
    { id: 'followups', label: 'Follow-ups', count: matches.followUps.length },
    { id: 'meetings', label: 'Meetings', count: matches.meetings.length },
    { id: 'team', label: 'Team', count: matches.team.length },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-3 bg-ink/50 backdrop-blur-[2px] animate-in fade-in duration-100"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Global search"
        onKeyDown={onKeyDown}
        className="bg-white rounded-2xl w-full max-w-2xl shadow-[0_24px_80px_rgba(11,23,48,0.35)] border border-line overflow-hidden flex flex-col max-h-[78vh]"
      >
        {/* Input */}
        <div className="flex items-center gap-2 px-4 h-14 border-b border-line shrink-0">
          <Search className="w-5 h-5 text-slate-500 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={selectable.length ? optionId(active) : undefined}
            aria-label="Search leads, follow-ups, meetings, team"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search leads, follow-ups, meetings, team…"
            className="flex-1 min-w-0 bg-transparent text-base text-ink placeholder:text-slate-500 outline-none"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); setScope('all'); inputRef.current?.focus(); }} aria-label="Clear search" className="p-1.5 rounded-md text-slate-500 hover:text-ink hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <span>Close</span>
            <kbd className="hidden sm:inline-block text-[10px] font-bold text-slate-500 border-l border-line pl-1.5">Esc</kbd>
          </button>
        </div>

        {/* Scope filter chips (shown while searching) */}
        {q && (
          <div className="flex items-center gap-1.5 px-3 py-2 border-b border-line bg-slate-50/70 overflow-x-auto shrink-0" role="group" aria-label="Filter search results">
            {scopeTabs.map((t) => {
              const on = scope === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => { setScope(t.id); inputRef.current?.focus(); }}
                  className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                    on ? 'bg-brand text-white border-brand' : 'bg-white text-slate-700 border-line hover:border-slate-400'
                  }`}
                >
                  {t.label} <span className={on ? 'opacity-80' : 'text-slate-500'}>{t.count}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-2 min-h-[8rem]">
          <p className="sr-only" role="status" aria-live="polite">
            {noMatches
              ? 'No matches'
              : q
                ? `${leadRows.length} leads, ${followUpRows.length} follow-ups, ${meetingRows.length} meetings, ${teamRows.length} team members${pageRows.length ? `, ${pageRows.length} pages` : ''}`
                : ''}
          </p>

          {noMatches ? (
            <div className="px-6 py-10 text-center">
              <span className="mx-auto mb-3 w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center" aria-hidden="true"><SearchX className="w-5 h-5" /></span>
              <p className="text-sm font-semibold text-ink">
                No {scope === 'all' ? 'results' : scope} match &ldquo;{q}&rdquo;
              </p>
              <p className="text-sm text-slate-600 mt-1">
                {scope !== 'all' ? 'Try switching back to All, or check the spelling.' : 'Check the spelling, or try a phone number, date, or name.'}
              </p>
              <ul id={listId} role="listbox" aria-label="Actions" ref={listRef} className="mt-4">
                <li
                  id={optionId(0)} data-row={0} role="option" aria-selected onClick={() => choose({ kind: 'create', id: 'create' })}
                  className="inline-flex items-center gap-1.5 btn btn-primary btn-md cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" /> Create &ldquo;{q.length > 28 ? q.slice(0, 28) + '…' : q}&rdquo; as a new lead
                </li>
              </ul>
            </div>
          ) : (
            <ul id={listId} role="listbox" aria-label="Results" ref={listRef}>
              {leadRows.length > 0 && (
                <li role="presentation">
                  <div className={groupLabel}>{q ? `Leads (${matches.leads.length})` : 'Recent leads'}</div>
                </li>
              )}
              {leadRows.map(leadRow)}

              {followUpRows.length > 0 && (
                <li role="presentation">
                  <div className={`${groupLabel} mt-1`}>Follow-ups ({matches.followUps.length})</div>
                </li>
              )}
              {followUpRows.map(followUpRow)}

              {meetingRows.length > 0 && (
                <li role="presentation">
                  <div className={`${groupLabel} mt-1`}>Meetings ({matches.meetings.length})</div>
                </li>
              )}
              {meetingRows.map(meetingRow)}

              {teamRows.length > 0 && (
                <li role="presentation">
                  <div className={`${groupLabel} mt-1`}>Team ({matches.team.length})</div>
                </li>
              )}
              {teamRows.map(teamRow)}

              {pageRows.length > 0 && (
                <li role="presentation"><div className={`${groupLabel} mt-1`}>Go to</div></li>
              )}
              {pageRows.map(pageRow)}

              {!q && leadRows.length === 0 && (
                <li role="presentation" className="px-6 py-10 text-center text-sm text-slate-600">No leads yet. Add your first lead to search it here.</li>
              )}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-slate-50 border-t border-line flex items-center justify-between gap-3 text-xs text-slate-600 shrink-0">
          <button type="button" onClick={onClose} className="font-semibold text-slate-700 hover:text-ink cursor-pointer">Cancel</button>
          <span className="hidden md:flex items-center gap-3 mr-auto ml-2" aria-hidden="true">
            <span className="flex items-center gap-1"><kbd className="px-1 border border-line rounded bg-white">↑</kbd><kbd className="px-1 border border-line rounded bg-white">↓</kbd> move</span>
            <span className="flex items-center gap-1"><kbd className="px-1 border border-line rounded bg-white"><CornerDownLeft className="w-3 h-3 inline" /></kbd> open</span>
          </span>
          <button
            type="button"
            onClick={() => { onClose(); onOpenAddLead(); }}
            className="inline-flex items-center gap-1 font-semibold text-brand hover:text-brand-dark cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> New lead
          </button>
        </div>
      </div>
    </div>
  );
};
