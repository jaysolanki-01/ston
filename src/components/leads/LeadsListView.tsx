import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  Phone,
  MessageCircle,
  MapPin,
  Clock,
  User as UserIcon,
  ExternalLink,
  ChevronDown,
  Building,
  AlertTriangle,
  Download,
  X,
  SlidersHorizontal,
  Flame,
  CheckCircle2,
  FileText,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { LeadPriority, PipelineStage, LeadStatus, Lead } from '../../types';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { DualTimeDisplay } from '../common/DualTimeDisplay';
import { QuickLogModal } from '../common/QuickLogModal';

interface LeadsListViewProps {
  onSelectLead: (leadId: string) => void;
  onAddLead: () => void;
}

export const LeadsListView: React.FC<LeadsListViewProps> = ({
  onSelectLead,
  onAddLead,
}) => {
  const { accessibleLeads, deleteLead } = useCRMData();
  const { isAdmin, users } = useAuth();

  // Search & Filter State
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');
  const [stageFilter, setStageFilter] = useState<string>('ALL');
  const [employeeFilter, setEmployeeFilter] = useState<string>('ALL');
  const [quickLogLead, setQuickLogLead] = useState<Lead | null>(null);
  const [quickLogChannel, setQuickLogChannel] = useState<'CALL' | 'WHATSAPP' | 'EMAIL' | 'NOTE'>('CALL');

  // Filter Active Count
  const activeFiltersCount =
    (statusFilter !== 'ALL' ? 1 : 0) +
    (priorityFilter !== 'ALL' ? 1 : 0) +
    (stageFilter !== 'ALL' ? 1 : 0) +
    (employeeFilter !== 'ALL' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0);

  const resetFilters = () => {
    setSearchQuery('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setStageFilter('ALL');
    setEmployeeFilter('ALL');
  };

  // Comprehensive Filtering
  const filtered = useMemo(() => {
    return accessibleLeads.filter((lead) => {
      // 1. Global Search (name, company, phone, email, city, requirement, etc.)
      const q = searchQuery.toLowerCase().trim();
      if (q) {
        const matchName = lead.name?.toLowerCase().includes(q);
        const matchComp = lead.company?.toLowerCase().includes(q);
        const matchPhone = lead.phone?.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''));
        const matchEmail = lead.email?.toLowerCase().includes(q);
        const matchCity = lead.city?.toLowerCase().includes(q);
        const matchState = lead.state?.toLowerCase().includes(q);
        const matchPincode = lead.postalCode?.toLowerCase().includes(q);
        const matchOwner = lead.ownerName?.toLowerCase().includes(q);
        const matchRequirement = lead.requirement?.toLowerCase().includes(q);
        const matchProduct = lead.productServiceRequired?.toLowerCase().includes(q);

        if (
          !matchName &&
          !matchComp &&
          !matchPhone &&
          !matchEmail &&
          !matchCity &&
          !matchState &&
          !matchPincode &&
          !matchOwner &&
          !matchRequirement &&
          !matchProduct
        ) {
          return false;
        }
      }

      // 2. Lead Status Filter
      if (statusFilter !== 'ALL' && lead.status !== statusFilter) {
        return false;
      }

      // 3. Priority Filter
      if (priorityFilter !== 'ALL' && lead.priority !== priorityFilter) {
        return false;
      }

      // 4. Pipeline Stage Filter
      if (stageFilter !== 'ALL' && lead.stage !== stageFilter) {
        return false;
      }

      // 5. Assigned Employee Filter (for Admins or all team views)
      if (employeeFilter !== 'ALL' && lead.ownerId !== employeeFilter) {
        return false;
      }

      return true;
    });
  }, [accessibleLeads, searchQuery, statusFilter, priorityFilter, stageFilter, employeeFilter]);

  // Aggregate Metrics for currently filtered leads
  const filteredPipelineValue = filtered
    .filter((l) => l.stage !== 'WON' && l.stage !== 'LOST')
    .reduce((acc, l) => acc + (l.dealValue || 0), 0);

  const handleExportCSV = () => {
    const headers = [
      'Company',
      'Contact Name',
      'Phone',
      'Email',
      'City',
      'State',
      'Pincode',
      'Country',
      'Status',
      'Priority',
      'Stage',
      'Deal Value',
      'Probability',
      'Assigned Employee',
    ];
    const rows = filtered.map((l) => [
      `"${l.company.replace(/"/g, '""')}"`,
      `"${l.name.replace(/"/g, '""')}"`,
      `"${l.phone}"`,
      `"${l.email}"`,
      `"${l.city}"`,
      `"${l.state || ''}"`,
      `"${l.postalCode || ''}"`,
      `"${l.country}"`,
      `"${l.status}"`,
      `"${l.priority}"`,
      l.stage,
      l.dealValue,
      l.probability,
      `"${l.ownerName}"`,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `sarvopaya_leads_export_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const priorityBadge = (priority: LeadPriority): string => {
    switch (priority) {
      case 'URGENT': return 'badge-red';
      case 'HIGH':   return 'badge-amber';
      case 'MEDIUM': return 'badge-blue';
      case 'LOW':    return 'badge-slate';
    }
  };

  const stageBadge = (stage: PipelineStage): string => {
    switch (stage) {
      case 'WON':  return 'badge-green';
      case 'LOST': return 'badge-red';
      case 'NEGOTIATION': return 'badge-purple';
      case 'PROPOSAL_SENT': return 'badge-blue';
      default: return 'badge-slate';
    }
  };

  return (
    <div className="space-y-4">
      {/* Page header & filter toolbar */}
      <div className="card p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="page-title text-lg">Leads Directory</h2>
              {activeFiltersCount > 0 && (
                <span className="badge badge-red">{activeFiltersCount} filter{activeFiltersCount > 1 ? 's' : ''}</span>
              )}
            </div>
            <p className="page-description">
              {filtered.length} of {accessibleLeads.length} leads
              {filteredPipelineValue > 0 && (
                <> · Active pipeline: <span className="font-semibold font-mono text-slate-700">{formatCurrency(filteredPipelineValue)}</span></>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            {activeFiltersCount > 0 && (
              <button onClick={resetFilters} className="btn btn-ghost btn-sm text-slate-500">
                <X className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
            <button onClick={handleExportCSV} className="btn btn-secondary btn-sm">
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button onClick={onAddLead} className="btn btn-dark btn-sm">
              <Plus className="w-3.5 h-3.5 text-brand" />
              New Lead
            </button>
          </div>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by company, contact, phone, email, city, requirement..."
            className="input input-lg pl-9 pr-8"
          />
          {searchQuery && (
            <button onClick={() => setSearchQuery('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-600 p-0.5 cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Filter row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100">
          <div>
            <label className="label-sm">Status</label>
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} className="select">
              <option value="ALL">All Statuses</option>
              {['New Lead','Contacted','Interested','Highly Interested','Waiting for Response','Meeting Pending','Meeting Completed','Proposal Sent','Price Discussion','Negotiation','Decision Pending','Won','Lost','On Hold'].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Priority</label>
            <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} className="select">
              <option value="ALL">All Priorities</option>
              <option value="URGENT">Urgent</option>
              <option value="HIGH">High</option>
              <option value="MEDIUM">Medium</option>
              <option value="LOW">Low</option>
            </select>
          </div>
          <div>
            <label className="label-sm">Pipeline Stage</label>
            <select value={stageFilter} onChange={e => setStageFilter(e.target.value)} className="select">
              <option value="ALL">All Stages</option>
              {['NEW','CONTACTED','QUALIFIED','MEETING_SCHEDULED','PROPOSAL_SENT','NEGOTIATION','WON','LOST'].map(s => (
                <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-sm">Assigned Rep</label>
            <select value={employeeFilter} onChange={e => setEmployeeFilter(e.target.value)} disabled={!isAdmin && users.length <= 1} className="select">
              <option value="ALL">{isAdmin ? 'All Team Members' : 'My Leads'}</option>
              {users.map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Desktop Table */}
      <div className="hidden md:block table-container">
        <table className="table">
          <thead>
            <tr>
              <th>Company &amp; Contact</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Stage</th>
              <th>Location</th>
              <th>Deal Value</th>
              <th>Assigned To</th>
              <th className="text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={8}>
                  <div className="empty-state">
                    <div className="empty-state-icon"><AlertTriangle className="w-6 h-6 text-amber-500" /></div>
                    <p className="empty-state-title">No leads match your filters</p>
                    <p className="empty-state-desc">Try adjusting the search or clearing filters.</p>
                    <button onClick={resetFilters} className="btn btn-dark btn-sm mt-4">Clear Filters</button>
                  </div>
                </td>
              </tr>
            ) : (
              filtered.map((lead) => (
                <tr key={lead.id} onClick={() => onSelectLead(lead.id)} className="cursor-pointer">
                  <td>
                    <div className="font-semibold text-slate-900 group-hover:text-brand">{lead.company}</div>
                    <div className="text-xs text-slate-500">{lead.name} · {lead.phone}</div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-brand shrink-0" />
                      <span className="text-xs text-slate-700">{lead.status}</span>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${priorityBadge(lead.priority)}`}>{lead.priority}</span>
                  </td>
                  <td>
                    <span className={`badge ${stageBadge(lead.stage)}`}>{lead.stage.replace(/_/g, ' ')}</span>
                  </td>
                  <td>
                    <div className="text-sm text-slate-700">{lead.city}{lead.state ? `, ${lead.state}` : ''}</div>
                    <div className="text-xs text-slate-500">{lead.country}</div>
                  </td>
                  <td>
                    <div className="font-mono font-semibold text-slate-900">{formatCurrency(lead.dealValue, lead.currency)}</div>
                    <div className="text-xs text-emerald-700">{lead.probability}% prob.</div>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <UserIcon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span className="text-sm text-slate-700">{lead.ownerName}</span>
                    </div>
                  </td>
                  <td className="text-right">
                    <div className="inline-flex items-center gap-1 opacity-70 hover:opacity-100">
                      <button
                        onClick={e => { e.stopPropagation(); setQuickLogChannel('NOTE'); setQuickLogLead(lead); }}
                        className="btn btn-secondary btn-sm py-1 px-2"
                        title="Log note"
                      >
                        <FileText className="w-3 h-3" />
                      </button>
                      <a
                        href={`tel:${lead.phone}`}
                        onClick={e => { e.stopPropagation(); setQuickLogChannel('CALL'); setQuickLogLead(lead); }}
                        className="btn btn-secondary btn-sm py-1 px-2"
                        title="Call"
                      >
                        <Phone className="w-3 h-3" />
                      </a>
                      <a
                        href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={e => { e.stopPropagation(); setQuickLogChannel('WHATSAPP'); setQuickLogLead(lead); }}
                        className="btn btn-secondary btn-sm py-1 px-2"
                        title="WhatsApp"
                      >
                        <MessageCircle className="w-3 h-3" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <div className="card">
            <div className="empty-state">
              <p className="empty-state-title">No leads found</p>
              <button onClick={resetFilters} className="btn btn-dark btn-sm mt-3">Reset Filters</button>
            </div>
          </div>
        ) : (
          filtered.map((lead) => (
            <div
              key={lead.id}
              onClick={() => onSelectLead(lead.id)}
              className="card-hover p-4 cursor-pointer space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-900">{lead.company}</div>
                  <div className="text-xs text-slate-500">{lead.name} · {lead.phone}</div>
                </div>
                <div className="font-mono font-semibold text-sm text-slate-900 shrink-0">
                  {formatCurrency(lead.dealValue, lead.currency)}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className={`badge ${priorityBadge(lead.priority)}`}>{lead.priority}</span>
                <span className={`badge ${stageBadge(lead.stage)}`}>{lead.stage.replace(/_/g, ' ')}</span>
                <span className="text-xs text-slate-500">{lead.status}</span>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500">Rep: <span className="font-medium text-slate-700">{lead.ownerName}</span></span>
                <button
                  onClick={e => { e.stopPropagation(); setQuickLogLead(lead); }}
                  className="btn btn-dark btn-sm text-xs"
                >
                  <FileText className="w-3 h-3 text-brand" />
                  Log
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {quickLogLead && (
        <QuickLogModal
          lead={quickLogLead}
          isOpen={!!quickLogLead}
          defaultChannel={quickLogChannel}
          onClose={() => setQuickLogLead(null)}
        />
      )}
    </div>
  );
};
