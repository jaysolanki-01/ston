import React, { useState } from 'react';
import {
  TrendingUp,
  X,
  History,
  CheckCircle2,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { Lead } from '../../types';
import { formatCurrency, formatDate } from '../../utils/timezone';

interface UpdatePricingModalProps {
  lead: Lead;
  isOpen: boolean;
  onClose: () => void;
  onPricingUpdated?: () => void;
}

export const UpdatePricingModal: React.FC<UpdatePricingModalProps> = ({
  lead,
  isOpen,
  onClose,
  onPricingUpdated,
}) => {
  const { addPricingEntry, pricingHistory } = useCRMData();

  const [newAmount, setNewAmount] = useState<number>(lead.latestPricePitched || lead.dealValue || 100000);
  const [discountAmount, setDiscountAmount] = useState<number>(lead.discountOffered || 0);
  const [notes, setNotes] = useState('');

  if (!isOpen) return null;

  const leadPricingEntries = pricingHistory.filter((p) => p.leadId === lead.id);
  const netDealValue = Math.max(0, newAmount - discountAmount);
  const discountPct = newAmount > 0 ? ((discountAmount / newAmount) * 100).toFixed(1) : '0';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newAmount <= 0) {
      alert('Please enter a valid price amount');
      return;
    }

    addPricingEntry(lead.id, newAmount, discountAmount, notes);
    onClose();
    if (onPricingUpdated) onPricingUpdated();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/60 rounded-t-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">Record Pricing Pitched</h2>
              <p className="text-xs text-slate-500">{lead.company} • Current: {formatCurrency(lead.dealValue, lead.currency)}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Revised Price Pitched ({lead.currency || 'INR'})
                </label>
                <input
                  type="number"
                  required
                  value={newAmount}
                  onChange={(e) => setNewAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm tabular-nums font-bold border border-slate-300 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Discount Concession (₹)
                </label>
                <input
                  type="number"
                  value={discountAmount}
                  onChange={(e) => setDiscountAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm tabular-nums border border-slate-300 rounded-lg bg-white"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-emerald-200 text-xs">
              <span className="text-slate-600">
                Discount: <strong className="text-emerald-800">{discountPct}%</strong>
              </span>
              <span className="font-semibold text-slate-700">
                New Net Deal Value:{' '}
                <strong className="text-emerald-700 tabular-nums text-sm">
                  {formatCurrency(netDealValue, lead.currency)}
                </strong>
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pricing Context / Concession Reason
            </label>
            <textarea
              rows={2}
              required
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Client requested 5% concession in exchange for 3-year contract lockin..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          {/* Previous Pricing History Table */}
          {leadPricingEntries.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <History className="w-3.5 h-3.5 text-slate-500" />
                <span>Historical Pricing Ledger ({leadPricingEntries.length})</span>
              </div>
              <div className="border border-slate-200 rounded-lg overflow-hidden text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-1.5">Date</th>
                      <th className="px-3 py-1.5">Amount</th>
                      <th className="px-3 py-1.5">Discount</th>
                      <th className="px-3 py-1.5">Added By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {leadPricingEntries.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="px-3 py-1.5 text-slate-500">{formatDate(p.createdAt)}</td>
                        <td className="px-3 py-1.5 tabular-nums font-bold text-slate-800">
                          {formatCurrency(p.amount, p.currency)}
                        </td>
                        <td className="px-3 py-1.5 text-slate-600">
                          {p.discountAmount ? formatCurrency(p.discountAmount, p.currency) : '—'}
                        </td>
                        <td className="px-3 py-1.5 text-slate-600">{p.createdByName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Save Pricing Revision
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
