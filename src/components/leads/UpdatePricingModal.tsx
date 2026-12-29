import React, { useEffect, useRef, useState } from 'react';
import { History, TrendingUp, X } from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead } from '../../types';
import { formatCurrency, formatDate } from '../../utils/timezone';

interface UpdatePricingModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  onPricingUpdated?: () => void;
}

const num = (s: string) => (s.trim() === '' ? 0 : Math.max(0, Number(s) || 0));

export const UpdatePricingModal: React.FC<UpdatePricingModalProps> = ({
  lead,
  isOpen,
  onClose,
  onPricingUpdated,
}) => {
  const { addPricingEntry, pricingHistory } = useCRMData();
  const amountRef = useRef<HTMLInputElement>(null);

  const [amountInput, setAmountInput] = useState('');
  const [discountInput, setDiscountInput] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const initial = lead.latestPricePitched || lead.dealValue || 0;
    setAmountInput(initial > 0 ? String(initial) : '');
    setDiscountInput(lead.discountOffered ? String(lead.discountOffered) : '');
    setNotes('');
    setSubmitted(false);
    const t = setTimeout(() => {
      amountRef.current?.focus();
      amountRef.current?.select();
    }, 20);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, lead.id]);

  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const amount = num(amountInput);
  const rawDiscount = num(discountInput);
  const discount = Math.min(rawDiscount, amount);
  const netDealValue = Math.max(0, amount - discount);
  const discountPct = amount > 0 ? Math.round((discount / amount) * 1000) / 10 : 0;
  const weightedRevenue = Math.round(netDealValue * ((lead.probability || 0) / 100));
  const currency = lead.currency || 'INR';

  const amountError = submitted && amount <= 0 ? 'Enter a quoted price greater than 0.' : '';
  const leadPricingEntries = pricingHistory.filter((p) => p.leadId === lead.id);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (amount <= 0) {
      amountRef.current?.focus();
      return;
    }

    addPricingEntry(lead.id, amount, discount, notes.trim() || undefined);
    onClose();
    onPricingUpdated?.();
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal max-w-xl" role="dialog" aria-modal="true" aria-labelledby="up-title">
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <TrendingUp className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="up-title" className="text-base font-semibold text-ink">
                Update pricing
              </h2>
              <p className="text-sm text-slate-600 truncate">
                {lead.company} · current {formatCurrency(lead.dealValue, currency)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form id="up-form" onSubmit={handleSubmit} noValidate className="modal-body space-y-4">
          <div className="rounded-xl border border-line bg-slate-50 p-4 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="up-amount" className="label">
                  Quoted price ({currency}) <span className="text-red-600" aria-hidden="true">*</span>
                </label>
                <input
                  id="up-amount"
                  ref={amountRef}
                  type="number"
                  inputMode="numeric"
                  min="0"
                  required
                  aria-required="true"
                  aria-invalid={!!amountError}
                  aria-describedby={amountError ? 'up-amount-e' : undefined}
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="e.g. 150000"
                  className="input tabular-nums font-semibold bg-white"
                />
                {amountError && (
                  <p id="up-amount-e" className="text-sm text-red-600 mt-1">
                    {amountError}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="up-discount" className="label">
                  Discount ({currency})
                </label>
                <input
                  id="up-discount"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  placeholder="0"
                  className="input tabular-nums bg-white"
                />
                {rawDiscount > amount && amount > 0 && (
                  <p className="text-xs text-amber-700 mt-1">
                    Discount is capped at the quoted price.
                  </p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-line text-sm">
              <div>
                <div className="text-xs text-slate-600">Discount</div>
                <div className="font-semibold text-ink tabular-nums">{discountPct}%</div>
              </div>
              <div>
                <div className="text-xs text-slate-600">New deal value</div>
                <div className="font-semibold text-emerald-700 tabular-nums" aria-live="polite">
                  {amount > 0 ? formatCurrency(netDealValue, currency) : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-600">Weighted ({lead.probability || 0}%)</div>
                <div className="font-semibold text-ink tabular-nums">
                  {amount > 0 ? formatCurrency(weightedRevenue, currency) : '—'}
                </div>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="up-notes" className="label">
              Notes <span className="text-slate-500 font-normal">(optional)</span>
            </label>
            <textarea
              id="up-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. 5% concession for a 2-year commitment…"
              className="textarea"
            />
          </div>

          {leadPricingEntries.length > 0 && (
            <div className="space-y-2 pt-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                <History className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Previous revisions ({leadPricingEntries.length})</span>
              </div>
              <div className="table-container max-h-44 overflow-auto">
                <table className="table text-xs">
                  <thead>
                    <tr>
                      <th scope="col">Date</th>
                      <th scope="col">Quoted</th>
                      <th scope="col">Discount</th>
                      <th scope="col">By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {leadPricingEntries.map((p) => (
                      <tr key={p.id}>
                        <td className="text-slate-600 whitespace-nowrap">{formatDate(p.createdAt)}</td>
                        <td className="tabular-nums font-semibold text-ink whitespace-nowrap">
                          {formatCurrency(p.amount, p.currency)}
                        </td>
                        <td className="tabular-nums text-slate-600 whitespace-nowrap">
                          {p.discountAmount ? formatCurrency(p.discountAmount, p.currency) : '—'}
                        </td>
                        <td className="text-slate-600 truncate max-w-[140px]">{p.createdByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </form>

        <div className="modal-footer">
          <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
            Cancel
          </button>
          <button type="submit" form="up-form" className="btn btn-primary btn-md">
            Save pricing
          </button>
        </div>
      </div>
    </div>
  );
};
