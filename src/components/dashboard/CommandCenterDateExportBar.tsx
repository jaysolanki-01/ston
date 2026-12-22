import React, { useState } from 'react';
import {
  Calendar,
  Download,
  Filter,
  FileSpreadsheet,
  X,
  Check,
  ChevronDown,
} from 'lucide-react';
import { Lead } from '../../types';

export type DateFilterPreset = 'ALL_TIME' | 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH' | 'LAST_MONTH' | 'THIS_QUARTER' | 'CUSTOM';

interface CommandCenterDateExportBarProps {
  leads: Lead[];
  onDateRangeChange: (preset: DateFilterPreset, startDate: string, endDate: string) => void;
  filteredCount: number;
  totalCount: number;
}

export const CommandCenterDateExportBar: React.FC<CommandCenterDateExportBarProps> = ({
  leads,
  onDateRangeChange,
  filteredCount,
  totalCount,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<DateFilterPreset>('ALL_TIME');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showExportModal, setShowExportModal] = useState(false);
  const [isCustomDropdownOpen, setIsCustomDropdownOpen] = useState(false);

  // Compute date ranges
  const computeDatesForPreset = (preset: DateFilterPreset): { start: string; end: string } => {
    const today = new Date();
    const formatDateStr = (d: Date) => {
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const todayStr = formatDateStr(today);

    if (preset === 'TODAY') {
      return { start: todayStr, end: todayStr };
    }
    if (preset === 'YESTERDAY') {
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      const yStr = formatDateStr(yesterday);
      return { start: yStr, end: yStr };
    }
    if (preset === 'THIS_WEEK') {
      const day = today.getDay(); // 0 is Sunday
      const diff = today.getDate() - day + (day === 0 ? -6 : 1); // Monday
      const monday = new Date(today);
      monday.setDate(diff);
      return { start: formatDateStr(monday), end: todayStr };
    }
    if (preset === 'THIS_MONTH') {
      const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
      return { start: formatDateStr(firstDay), end: todayStr };
    }
    if (preset === 'LAST_MONTH') {
      const firstDay = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDay = new Date(today.getFullYear(), today.getMonth(), 0);
      return { start: formatDateStr(firstDay), end: formatDateStr(lastDay) };
    }
    if (preset === 'THIS_QUARTER') {
      const currentQuarter = Math.floor(today.getMonth() / 3);
      const startQuarter = new Date(today.getFullYear(), currentQuarter * 3, 1);
      return { start: formatDateStr(startQuarter), end: todayStr };
    }
    return { start: '', end: '' };
  };

  const handleSelectPreset = (preset: DateFilterPreset) => {
    setSelectedPreset(preset);
    if (preset !== 'CUSTOM') {
      const range = computeDatesForPreset(preset);
      setCustomStart(range.start);
      setCustomEnd(range.end);
      onDateRangeChange(preset, range.start, range.end);
    }
  };

  const handleApplyCustomDates = () => {
    if (customStart && customEnd) {
      setSelectedPreset('CUSTOM');
      onDateRangeChange('CUSTOM', customStart, customEnd);
      setIsCustomDropdownOpen(false);
    }
  };

  const handleClearDateFilter = () => {
    setSelectedPreset('ALL_TIME');
    setCustomStart('');
    setCustomEnd('');
    onDateRangeChange('ALL_TIME', '', '');
  };

  // Export handlers
  const handleExportData = (exportType: 'CURRENT_FILTER' | 'ALL_DATA' | 'CUSTOM_RANGE', start?: string, end?: string) => {
    let dataToExport = leads;

    if (exportType === 'CURRENT_FILTER') {
      // already filtered
      dataToExport = leads;
    } else if (exportType === 'CUSTOM_RANGE' && start && end) {
      dataToExport = leads.filter((l) => {
        const leadDate = (l.createdAt || '').slice(0, 10);
        return leadDate >= start && leadDate <= end;
      });
    }

    const headers = [
      'ID',
      'Lead Date',
      'Company Name',
      'Contact Person',
      'Phone Number',
      'WhatsApp',
      'Email Address',
      'City',
      'State',
      'Country',
      'Pipeline Stage',
      'Status',
      'Priority',
      'Lead Source',
      'Industry',
      'Deal Value (INR)',
      'Probability (%)',
      'Expected Revenue (INR)',
      'Sales Executive / Owner',
      'Requirement Details',
      'Next Action',
      'Next Follow-up Due',
    ];

    const rows = dataToExport.map((l) => [
      `"${l.id}"`,
      `"${(l.createdAt || '').slice(0, 10)}"`,
      `"${(l.company || '').replace(/"/g, '""')}"`,
      `"${(l.contactPerson || l.name || '').replace(/"/g, '""')}"`,
      `"${l.phone || ''}"`,
      `"${l.whatsapp || ''}"`,
      `"${l.email || ''}"`,
      `"${l.city || ''}"`,
      `"${l.state || ''}"`,
      `"${l.country || ''}"`,
      `"${l.stage || ''}"`,
      `"${l.status || ''}"`,
      `"${l.priority || ''}"`,
      `"${l.source || ''}"`,
      `"${(l.industry || '').replace(/"/g, '""')}"`,
      l.dealValue || 0,
      l.probability || 0,
      l.expectedRevenue || 0,
      `"${(l.ownerName || '').replace(/"/g, '""')}"`,
      `"${(l.requirement || '').replace(/"/g, '""')}"`,
      `"${(l.nextAction || '').replace(/"/g, '""')}"`,
      `"${l.nextFollowUpDate || ''} ${l.nextFollowUpTime || ''}"`.trim(),
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const filenameTag =
      selectedPreset === 'CUSTOM'
        ? `custom_${customStart}_to_${customEnd}`
        : selectedPreset.toLowerCase();
    link.setAttribute('download', `sarvopaya_command_center_${filenameTag}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setShowExportModal(false);
  };

  const presetLabels: Record<DateFilterPreset, string> = {
    ALL_TIME: 'All Time',
    TODAY: 'Today',
    YESTERDAY: 'Yesterday',
    THIS_WEEK: 'This Week',
    THIS_MONTH: 'This Month',
    LAST_MONTH: 'Last Month',
    THIS_QUARTER: 'This Quarter',
    CUSTOM: 'Custom Date',
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-4 shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Left: Date Section Label & Quick Presets */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 pr-2 border-r border-slate-200 text-xs font-bold text-slate-800">
            <Calendar className="w-4 h-4 text-brand" />
            <span>Date Range:</span>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            {(['ALL_TIME', 'TODAY', 'THIS_WEEK', 'THIS_MONTH', 'LAST_MONTH', 'THIS_QUARTER'] as DateFilterPreset[]).map((preset) => {
              const isActive = selectedPreset === preset;
              return (
                <button
                  key={preset}
                  onClick={() => handleSelectPreset(preset)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#0F1115] text-white shadow-2xs font-bold'
                      : 'bg-slate-100/90 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {presetLabels[preset]}
                </button>
              );
            })}

            {/* Custom Date Selector Toggle Button */}
            <div className="relative">
              <button
                onClick={() => setIsCustomDropdownOpen(!isCustomDropdownOpen)}
                className={`px-2.5 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1 ${
                  selectedPreset === 'CUSTOM'
                    ? 'bg-brand text-white font-bold shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>{selectedPreset === 'CUSTOM' ? `${customStart} to ${customEnd}` : 'Custom Dates...'}</span>
                <ChevronDown className="w-3 h-3" />
              </button>

              {/* Popover Custom Date Selector */}
              {isCustomDropdownOpen && (
                <div className="absolute left-0 mt-2 z-30 w-72 bg-white rounded-xl border border-slate-200 shadow-xl p-3.5 space-y-3">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="text-xs font-bold text-slate-900 flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-brand" />
                      Select Date Interval
                    </span>
                    <button
                      onClick={() => setIsCustomDropdownOpen(false)}
                      className="text-slate-500 hover:text-slate-600 p-0.5"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div>
                      <label className="text-xs font-semibold text-slate-500 block mb-1">Start Date</label>
                      <input
                        type="date"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="w-full text-xs tabular-nums px-2.5 py-1.5 border border-slate-200 rounded-lg outline-none focus:border-brand"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-500 block mb-1">End Date</label>
                      <input
                        type="date"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="w-full text-xs tabular-nums px-2.5 py-1.5 border border-slate-200 rounded-lg outline-none focus:border-brand"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-100">
                    <button
                      onClick={() => {
                        handleClearDateFilter();
                        setIsCustomDropdownOpen(false);
                      }}
                      className="px-2.5 py-1 text-xs font-medium text-slate-500 hover:text-slate-700 cursor-pointer"
                    >
                      Reset
                    </button>
                    <button
                      disabled={!customStart || !customEnd}
                      onClick={handleApplyCustomDates}
                      className="px-3 py-1 bg-brand hover:bg-red-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors shadow-2xs"
                    >
                      Apply Filter
                    </button>
                  </div>
                </div>
              )}
            </div>

            {selectedPreset !== 'ALL_TIME' && (
              <button
                onClick={handleClearDateFilter}
                className="p-1 text-slate-500 hover:text-red-600 transition-colors cursor-pointer rounded-md hover:bg-red-50"
                title="Clear date filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Right: Date Status & Export Button */}
        <div className="flex items-center justify-between sm:justify-end gap-3 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
          <div className="text-xs text-slate-500">
            <span>Range: </span>
            <strong className="text-slate-800 font-semibold">{presetLabels[selectedPreset]}</strong>
            {selectedPreset !== 'ALL_TIME' && customStart && (
              <span className="tabular-nums text-slate-600 ml-1">
                ({customStart} → {customEnd || customStart})
              </span>
            )}
            <span className="text-slate-500 ml-1.5">
              · <strong>{filteredCount}</strong> of {totalCount} leads
            </span>
          </div>

          {/* Export Data Button */}
          <button
            onClick={() => setShowExportModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#0F1115] hover:bg-black text-white text-xs font-bold rounded-xl transition-all shadow-2xs cursor-pointer hover:shadow-xs shrink-0"
          >
            <Download className="w-3.5 h-3.5 text-brand" />
            <span>Export Data</span>
          </button>
        </div>
      </div>

      {/* Export Options & Custom Date Range Modal */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between p-4 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#0F1115] text-brand flex items-center justify-center">
                  <FileSpreadsheet className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Export Command Center Data</h3>
                  <p className="text-xs text-slate-500">Generate complete CSV report with custom date filtering</p>
                </div>
              </div>
              <button
                onClick={() => setShowExportModal(false)}
                className="p-1 rounded-lg text-slate-500 hover:text-slate-600 hover:bg-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  1. Current Filtered Range ({filteredCount} Leads)
                </span>
                <button
                  onClick={() => handleExportData('CURRENT_FILTER')}
                  className="w-full p-3 text-left border border-slate-200 hover:border-slate-900 rounded-xl hover:bg-slate-50 transition-all cursor-pointer flex items-center justify-between group"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 group-hover:text-black">
                      Export Current View ({presetLabels[selectedPreset]})
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Exports leads matching current dates ({customStart || 'All'} to {customEnd || 'Present'})
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-slate-500 group-hover:text-brand" />
                </button>
              </div>

              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                  2. Full Historical Database ({totalCount} Leads)
                </span>
                <button
                  onClick={() => handleExportData('ALL_DATA')}
                  className="w-full p-3 text-left border border-slate-200 hover:border-slate-900 rounded-xl hover:bg-slate-50 transition-all cursor-pointer flex items-center justify-between group"
                >
                  <div>
                    <div className="text-xs font-bold text-slate-900 group-hover:text-black">
                      Export All Lifetime Company Leads
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Complete CRM ledger with all stages, pricing history, and decision-maker contact details.
                    </div>
                  </div>
                  <Download className="w-4 h-4 text-slate-500 group-hover:text-brand" />
                </button>
              </div>

              {/* Custom Date Range Specific Export Section */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/90 space-y-3">
                <span className="text-xs font-bold text-slate-900 block flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-brand" />
                  3. Export Specific Custom Date Range
                </span>
                
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1">From Date</label>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="w-full text-xs tabular-nums p-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-brand"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-500 uppercase block mb-1">To Date</label>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="w-full text-xs tabular-nums p-2 border border-slate-300 rounded-lg bg-white outline-none focus:border-brand"
                    />
                  </div>
                </div>

                <button
                  disabled={!customStart || !customEnd}
                  onClick={() => handleExportData('CUSTOM_RANGE', customStart, customEnd)}
                  className="w-full py-2 bg-brand hover:bg-red-700 disabled:opacity-40 text-white text-xs font-bold rounded-lg cursor-pointer transition-colors shadow-2xs flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Custom Date Range CSV</span>
                </button>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border-t border-slate-200 text-right">
              <button
                onClick={() => setShowExportModal(false)}
                className="px-4 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
