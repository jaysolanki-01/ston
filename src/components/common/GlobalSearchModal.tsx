import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Building,
  User,
  Phone,
  Mail,
  ArrowRight,
  X,
  FileText,
  Calendar,
  Clock,
  Sparkles,
} from 'lucide-react';
import { Lead } from '../../types';
import { formatCurrency } from '../../utils/timezone';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  leads: Lead[];
  onSelectLead: (leadId: string) => void;
  onOpenAddLead: () => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  isOpen,
  onClose,
  leads,
  onSelectLead,
  onOpenAddLead,
}) => {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  // The query is kept after the modal closes (e.g. after opening a result) and only
  // cleared manually with the ✕ button. On reopen the text is selected so typing replaces it.
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      }, 50);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ⌘K / Ctrl+K is handled (toggled) by the app shell; handling it here too
      // closed the modal in the same keypress that opened it.
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const q = query.toLowerCase().trim();
  const results = q
    ? leads.filter((l) => {
        return (
          l.company?.toLowerCase().includes(q) ||
          l.name?.toLowerCase().includes(q) ||
          l.phone?.replace(/\s+/g, '').includes(q.replace(/\s+/g, '')) ||
          l.email?.toLowerCase().includes(q) ||
          l.city?.toLowerCase().includes(q) ||
          l.ownerName?.toLowerCase().includes(q) ||
          l.requirement?.toLowerCase().includes(q)
        );
      }).slice(0, 8)
    : leads.slice(0, 5); // Recent suggestions

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-100"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div role="dialog" aria-modal="true" aria-label="Search leads" className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[80vh]">
        {/* Search Input Bar */}
        <div className="p-3.5 border-b border-slate-200 flex items-center gap-3 bg-slate-50/50">
          <Search className="w-5 h-5 text-slate-500 shrink-0 ml-1" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type company, client, phone, email or location..."
            className="w-full bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-500 outline-none"
          />
          {query && (
            <button
              onClick={() => { setQuery(''); inputRef.current?.focus(); }}
              aria-label="Clear search"
              className="p-1 rounded-md text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:border-slate-400 hover:text-ink cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Close</span>
            <kbd className="hidden sm:inline-block text-[10px] tabular-nums font-bold text-slate-500 border-l border-slate-200 pl-1.5">Esc</kbd>
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 divide-y divide-slate-100 text-xs">
          <div className="px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            {q ? `Matching Prospects (${results.length})` : 'Quick Jump / Recent Leads'}
          </div>

          {results.length === 0 ? (
            <div className="p-8 text-center text-slate-500 space-y-2">
              <p className="font-semibold text-slate-700">No leads found matching &ldquo;{query}&rdquo;</p>
              <p className="text-xs text-slate-500">Double check spelling or add as a new contact.</p>
              <button
                onClick={() => {
                  onClose();
                  onOpenAddLead();
                }}
                className="mt-2 px-3 py-1.5 bg-[#0F1115] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                + Create New Lead
              </button>
            </div>
          ) : (
            results.map((lead) => (
              <div
                key={lead.id}
                onClick={() => {
                  onSelectLead(lead.id);
                  onClose();
                }}
                className="p-3 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer flex items-center justify-between gap-3 group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-slate-100 group-hover:bg-[#0F1115] group-hover:text-white transition-colors flex items-center justify-center font-bold text-slate-700 shrink-0">
                    <Building className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <div className="font-bold text-slate-900 group-hover:text-brand transition-colors truncate">
                      {lead.company}
                    </div>
                    <div className="text-xs text-slate-500 truncate flex items-center gap-1.5">
                      <span>{lead.name}</span>
                      <span>·</span>
                      <span>{lead.city}</span>
                      <span>·</span>
                      <span className="tabular-nums text-slate-700">{lead.phone}</span>
                    </div>
                  </div>
                </div>

                <div className="text-right shrink-0 flex items-center gap-3">
                  <div>
                    <div className="tabular-nums font-bold text-slate-900">
                      {formatCurrency(lead.dealValue, lead.currency)}
                    </div>
                    <div className="text-xs text-slate-500">
                      {lead.stage.replace(/_/g, ' ')}
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-slate-800 transition-colors" />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <button type="button" onClick={onClose} className="font-semibold text-slate-600 hover:text-ink cursor-pointer">
            Cancel
          </button>
          <button
            onClick={() => {
              onClose();
              onOpenAddLead();
            }}
            className="text-slate-800 hover:text-brand font-bold cursor-pointer"
          >
            + Add New Opportunity
          </button>
        </div>
      </div>
    </div>
  );
};
