import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowRight, CornerDownLeft, Plus, Search, SearchX, X } from 'lucide-react';
import { Lead } from '../../types';
import { formatCurrency } from '../../utils/timezone';
import { stageMeta } from '../../utils/stages';

export interface SearchPage { id: string; label: string; icon: LucideIcon }

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  leads: Lead[];
  onSelectLead: (leadId: string) => void;
  onOpenAddLead: () => void;
  /** Pages the user can jump to by typing their name */
  pages?: SearchPage[];
  onNavigate?: (view: string) => void;
}

type Field = { key: string; label: string; weight: number; value: (l: Lead) => string | undefined };

// Higher weight = stronger signal. Company and contact names matter most.
const FIELDS: Field[] = [
  { key: 'company', label: 'Company', weight: 100, value: (l) => l.company },
  { key: 'name', label: 'Contact', weight: 80, value: (l) => l.name },
  { key: 'contactPerson', label: 'Contact', weight: 75, value: (l) => l.contactPerson },
  { key: 'phone', label: 'Phone', weight: 70, value: (l) => l.phone },
  { key: 'whatsapp', label: 'WhatsApp', weight: 65, value: (l) => l.whatsapp },
  { key: 'email', label: 'Email', weight: 60, value: (l) => l.email },
  { key: 'city', label: 'City', weight: 50, value: (l) => l.city },
  { key: 'ownerName', label: 'Owner', weight: 40, value: (l) => l.ownerName },
  { key: 'industry', label: 'Industry', weight: 30, value: (l) => l.industry },
  { key: 'requirement', label: 'Requirement', weight: 20, value: (l) => l.requirement },
];

const digits = (s: string) => s.replace(/\D/g, '');

interface Hit { lead: Lead; score: number; via?: { label: string; text: string } }

function search(leads: Lead[], raw: string): Hit[] {
  const q = raw.toLowerCase().trim();
  if (!q) return [];
  const qDigits = digits(q);
  const hits: Hit[] = [];
  for (const lead of leads) {
    let best = 0;
    let via: Hit['via'];
    for (const f of FIELDS) {
      const v = f.value(lead);
      if (!v) continue;
      const lv = v.toLowerCase();
      let s = 0;
      if (f.key === 'phone' || f.key === 'whatsapp') {
        if (qDigits.length >= 3 && digits(v).includes(qDigits)) s = f.weight;
      } else if (lv === q) s = f.weight + 40;
      else if (lv.startsWith(q)) s = f.weight + 25;
      else if (lv.split(/[\s,.-]+/).some((w) => w.startsWith(q))) s = f.weight + 12;
      else if (lv.includes(q)) s = f.weight;
      if (s > best) {
        best = s;
        via = f.key === 'company' || f.key === 'name' ? undefined : { label: f.label, text: v };
      }
    }
    if (best > 0) hits.push({ lead, score: best, via });
  }
  return hits.sort((a, b) => b.score - a.score || b.lead.updatedAt.localeCompare(a.lead.updatedAt)).slice(0, 8);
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
  | { kind: 'lead'; id: string; hit: Hit }
  | { kind: 'page'; id: string; page: SearchPage }
  | { kind: 'create'; id: string };

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen, onClose, leads, onSelectLead, onOpenAddLead, pages = [], onNavigate,
}) => {
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const opener = useRef<Element | null>(null);
  const uid = useId();
  const listId = `${uid}-list`;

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

  const rows: Row[] = useMemo(() => {
    const out: Row[] = [];
    if (!q) {
      [...leads].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5)
        .forEach((l) => out.push({ kind: 'lead', id: `l-${l.id}`, hit: { lead: l, score: 0 } }));
      return out;
    }
    search(leads, q).forEach((h) => out.push({ kind: 'lead', id: `l-${h.lead.id}`, hit: h }));
    const lq = q.toLowerCase();
    pages.filter((p) => p.label.toLowerCase().includes(lq)).slice(0, 3)
      .forEach((p) => out.push({ kind: 'page', id: `p-${p.id}`, page: p }));
    return out;
  }, [leads, pages, q]);

  const leadRows = rows.filter((r) => r.kind === 'lead');
  const pageRows = rows.filter((r) => r.kind === 'page');
  const noMatches = q !== '' && rows.length === 0;
  // The "create" action is the last selectable row when nothing matched, so Enter works there too
  const selectable: Row[] = noMatches ? [{ kind: 'create', id: 'create' }] : rows;

  useEffect(() => { setActive(0); }, [q, isOpen]);
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-row="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (row: Row | undefined) => {
    if (!row) return;
    onClose();
    if (row.kind === 'lead') onSelectLead(row.hit.lead.id);
    else if (row.kind === 'page') onNavigate?.(row.page.id);
    else onOpenAddLead();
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

  const leadRow = (row: Extract<Row, { kind: 'lead' }>) => {
    const { lead, via } = row.hit;
    const i = idx(row);
    const isActive = i === active;
    const stage = stageMeta(lead.stage);
    return (
      <li
        key={row.id}
        id={optionId(i)}
        data-row={i}
        role="option"
        aria-selected={isActive}
        onMouseMove={() => { if (!isActive) setActive(i); }}
        onClick={() => choose(row)}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer ${isActive ? 'bg-brand-light' : ''}`}
      >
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

  const pageRow = (row: Extract<Row, { kind: 'page' }>) => {
    const i = idx(row);
    const isActive = i === active;
    const Icon = row.page.icon;
    return (
      <li
        key={row.id}
        id={optionId(i)}
        data-row={i}
        role="option"
        aria-selected={isActive}
        onMouseMove={() => { if (!isActive) setActive(i); }}
        onClick={() => choose(row)}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer ${isActive ? 'bg-brand-light' : ''}`}
      >
        <span className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isActive ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700'}`} aria-hidden="true"><Icon className="w-[18px] h-[18px]" /></span>
        <span className="flex-1 text-sm font-semibold text-ink"><Highlight text={row.page.label} query={q} /></span>
        <ArrowRight className="w-4 h-4 text-slate-500" aria-hidden="true" />
      </li>
    );
  };

  const groupLabel = 'px-3 pt-2 pb-1 text-xs font-semibold text-slate-600';

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] sm:pt-[12vh] px-3 bg-ink/50 backdrop-blur-[2px] animate-in fade-in duration-100"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search leads"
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
            aria-label="Search leads"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by company, contact, phone, email or city"
            className="flex-1 min-w-0 bg-transparent text-base text-ink placeholder:text-slate-500 outline-none"
          />
          {query && (
            <button type="button" onClick={() => { setQuery(''); inputRef.current?.focus(); }} aria-label="Clear search" className="p-1.5 rounded-md text-slate-500 hover:text-ink hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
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

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-2 min-h-[8rem]">
          <p className="sr-only" role="status" aria-live="polite">
            {noMatches ? 'No matches' : q ? `${leadRows.length} leads${pageRows.length ? `, ${pageRows.length} pages` : ''}` : ''}
          </p>

          {noMatches ? (
            <div className="px-6 py-10 text-center">
              <span className="mx-auto mb-3 w-11 h-11 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center" aria-hidden="true"><SearchX className="w-5 h-5" /></span>
              <p className="text-sm font-semibold text-ink">No leads match &ldquo;{q}&rdquo;</p>
              <p className="text-sm text-slate-600 mt-1">Check the spelling, or try a phone number or city.</p>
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
                  <div className={groupLabel}>{q ? `Leads (${leadRows.length})` : 'Recent leads'}</div>
                </li>
              )}
              {leadRows.map((r) => leadRow(r as Extract<Row, { kind: 'lead' }>))}
              {pageRows.length > 0 && (
                <li role="presentation"><div className={`${groupLabel} mt-1`}>Go to</div></li>
              )}
              {pageRows.map((r) => pageRow(r as Extract<Row, { kind: 'page' }>))}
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
