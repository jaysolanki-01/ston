import React, { useState } from 'react';
import {
  Users,
  TrendingUp,
  Clock,
  Calendar,
  AlertCircle,
  Filter,
  DollarSign,
  ArrowUpRight,
  UserCheck,
  CheckCircle2,
  PieChart as PieChartIcon,
  BarChart3,
  Layers,
  ArrowRight,
  Mail,
  Sparkles,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
  LineChart,
  Line,
} from 'recharts';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { localDateStr } from '../../utils/dates';
import { PipelineStage } from '../../types';
import { AllClientsMap } from '../dashboard/AllClientsMap';
import { CommandCenterDateExportBar, DateFilterPreset } from '../dashboard/CommandCenterDateExportBar';
import { RecentActivityFeed } from '../dashboard/RecentActivityFeed';
import { MorningBriefModal } from '../common/MorningBriefModal';

interface AdminDashboardProps {
  onSelectLead: (leadId: string) => void;
  onOpenPipeline: () => void;
  onOpenTeam: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onSelectLead,
  onOpenPipeline,
  onOpenTeam,
}) => {
  const { leads, followUps, meetings, activities, adminLeadFilter, setAdminLeadFilter } = useCRMData();
  const { users } = useAuth();

  const [activeChartMetric, setActiveChartMetric] = useState<'pipeline' | 'conversion' | 'combined'>('combined');
  const [dateFilterPreset, setDateFilterPreset] = useState<DateFilterPreset>('ALL_TIME');
  const [dateStart, setDateStart] = useState<string>('');
  const [dateEnd, setDateEnd] = useState<string>('');
  const [showMorningBriefModal, setShowMorningBriefModal] = useState(false);

  const handleDateRangeChange = (preset: DateFilterPreset, start: string, end: string) => {
    setDateFilterPreset(preset);
    setDateStart(start);
    setDateEnd(end);
  };

  // Filter leads based on Admin selected rep or "ALL" or "MY_LEADS" AND Date range
  const filteredLeads = leads.filter((l) => {
    // Rep Filter
    if (adminLeadFilter === 'MY_LEADS' && l.ownerId !== 'user-admin') {
      return false;
    }
    if (adminLeadFilter !== 'ALL' && adminLeadFilter !== 'MY_LEADS' && l.ownerId !== adminLeadFilter) {
      return false;
    }

    // Date Range Filter
    if (dateFilterPreset !== 'ALL_TIME' && dateStart && dateEnd) {
      const leadDate = (l.createdAt || '').slice(0, 10);
      if (leadDate < dateStart || leadDate > dateEnd) {
        return false;
      }
    }

    return true;
  });

  // KPI Calculations
  const totalLeads = filteredLeads.length;
  const wonLeads = filteredLeads.filter((l) => l.stage === 'WON');
  const lostLeads = filteredLeads.filter((l) => l.stage === 'LOST');
  const activeOpportunities = filteredLeads.filter((l) => l.stage !== 'WON' && l.stage !== 'LOST');

  const totalPipelineValue = activeOpportunities.reduce((acc, l) => acc + (l.dealValue || 0), 0);
  const weightedPipelineValue = activeOpportunities.reduce((acc, l) => acc + (l.expectedRevenue || 0), 0);
  const totalWonRevenue = wonLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
  const totalLostRevenue = lostLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);

  const conversionRate =
    totalLeads > 0 ? Math.round((wonLeads.length / (wonLeads.length + lostLeads.length || 1)) * 100) : 0;
  const avgDealValue = totalLeads > 0 ? Math.round(totalPipelineValue / (activeOpportunities.length || 1)) : 0;

  const todayStr = localDateStr();
  const followUpsDueToday = followUps.filter((f) => f.dueDate === todayStr && f.status === 'PENDING').length;
  const overdueFollowUps = followUps.filter((f) => f.dueDate < todayStr && f.status !== 'COMPLETED').length;
  const upcomingMeetingsCount = meetings.filter((m) => m.date >= todayStr && m.status === 'Scheduled').length;

  const funnelStages: { stage: PipelineStage; label: string }[] = [
    { stage: 'NEW', label: 'New Lead' },
    { stage: 'CONTACTED', label: 'Contacted' },
    { stage: 'QUALIFIED', label: 'Qualified' },
    { stage: 'MEETING_SCHEDULED', label: 'Meeting Scheduled' },
    { stage: 'PROPOSAL_SENT', label: 'Proposal Sent' },
    { stage: 'NEGOTIATION', label: 'In Negotiation' },
    { stage: 'WON', label: 'Closed Won' },
  ];

  // ==========================================
  // RECHARTS DATA PREPARATION BY EMPLOYEE
  // ==========================================
  const employeePerformanceData = users.map((user) => {
    const userLeads = leads.filter((l) => {
      if (l.ownerId !== user.id) return false;
      if (dateFilterPreset !== 'ALL_TIME' && dateStart && dateEnd) {
        const leadDate = (l.createdAt || '').slice(0, 10);
        if (leadDate < dateStart || leadDate > dateEnd) return false;
      }
      return true;
    });
    const userWonLeads = userLeads.filter((l) => l.stage === 'WON');
    const userLostLeads = userLeads.filter((l) => l.stage === 'LOST');
    const userActiveLeads = userLeads.filter((l) => l.stage !== 'WON' && l.stage !== 'LOST');

    const pipelineValue = userActiveLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
    const wonRevenue = userWonLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
    const decidedDeals = userWonLeads.length + userLostLeads.length;

    // Conversion rate: won / (won + lost) * 100
    const winRate = decidedDeals > 0 ? Math.round((userWonLeads.length / decidedDeals) * 100) : 0;

    // Pipeline value in Lakhs / Thousands for clean charts
    const pipelineInLakhs = Math.round((pipelineValue / 100000) * 10) / 10;
    const wonInLakhs = Math.round((wonRevenue / 100000) * 10) / 10;

    return {
      id: user.id,
      name: user.name.replace(' (Admin)', ''),
      role: user.role === 'ADMIN' ? 'Admin' : 'Sales Rep',
      totalLeads: userLeads.length,
      activeDeals: userActiveLeads.length,
      wonDeals: userWonLeads.length,
      lostDeals: userLostLeads.length,
      pipelineValue,
      pipelineInLakhs,
      wonRevenue,
      wonInLakhs,
      winRate,
    };
  });

  // Custom Recharts Tooltip for high visual fidelity
  const CustomPerformanceTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-[#0F1115] text-white p-3.5 rounded-xl border border-slate-700 shadow-xl text-xs space-y-1.5 min-w-[200px]">
          <div className="flex items-center justify-between border-b border-slate-700 pb-1">
            <span className="font-bold text-sm text-white">{label}</span>
            <span className="text-xs text-slate-500 tabular-nums">({data.role})</span>
          </div>

          <div className="flex items-center justify-between pt-0.5">
            <span className="text-slate-500">Active Pipeline:</span>
            <span className="tabular-nums font-bold text-amber-400">{formatCurrency(data.pipelineValue)}</span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-slate-500">Closed Won:</span>
            <span className="tabular-nums font-bold text-emerald-400">{formatCurrency(data.wonRevenue)}</span>
          </div>

          <div className="flex items-center justify-between border-t border-slate-800 pt-1">
            <span className="text-slate-500">Win Rate:</span>
            <span className="tabular-nums font-black text-brand">{data.winRate}%</span>
          </div>

          <div className="text-xs text-slate-500 text-right pt-0.5">
            {data.wonDeals} Won · {data.lostDeals} Lost · {data.activeDeals} Active
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="page-title">Command Center</h1>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Live" />
          </div>
          <p className="page-description">Real-time pipeline analytics, revenue attribution &amp; team performance.</p>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowMorningBriefModal(true)}
            className="btn btn-secondary btn-sm"
          >
            <Mail className="w-3.5 h-3.5 text-brand" />
            Morning Brief
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            {(['ALL', 'MY_LEADS'] as const).map(opt => (
              <button
                key={opt}
                onClick={() => setAdminLeadFilter(opt)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                  adminLeadFilter === opt
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {opt === 'ALL' ? 'All Leads' : 'My Leads'}
              </button>
            ))}
            <select
              value={adminLeadFilter.startsWith('user-') && adminLeadFilter !== 'MY_LEADS' ? adminLeadFilter : ''}
              onChange={(e) => { if (e.target.value) setAdminLeadFilter(e.target.value); }}
              className="text-xs px-2 py-1 bg-white border border-slate-200 rounded-md text-slate-700 outline-none cursor-pointer"
            >
              <option value="">By Rep...</option>
              {users.filter(u => u.id !== 'user-admin').map(u => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Date Range Selector & Data Export Tool */}
      <CommandCenterDateExportBar
        leads={filteredLeads}
        onDateRangeChange={handleDateRangeChange}
        filteredCount={filteredLeads.length}
        totalCount={leads.length}
      />

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Pipeline</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-blue-600" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
            {formatCurrency(totalPipelineValue)}
          </div>
          <div className="text-xs text-slate-500">
            Weighted: <span className="font-semibold text-emerald-700 tabular-nums">{formatCurrency(weightedPipelineValue)}</span>
          </div>
        </div>

        <div className="stat-card border-emerald-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Closed Won</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div className="text-2xl font-bold text-emerald-800 tabular-nums tracking-tight">
            {formatCurrency(totalWonRevenue)}
          </div>
          <div className="text-xs text-emerald-700">
            {wonLeads.length} {wonLeads.length === 1 ? 'deal' : 'deals'} won
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Active Deals</span>
            <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center">
              <Layers className="w-4 h-4 text-slate-600" />
            </div>
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums tracking-tight">
            {activeOpportunities.length}
          </div>
          <div className="text-xs text-slate-500">
            Avg: <span className="font-semibold tabular-nums">{formatCurrency(avgDealValue)}</span>
          </div>
        </div>

        <div className="stat-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Win Rate</span>
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center">
              <ArrowUpRight className="w-4 h-4 text-brand" />
            </div>
          </div>
          <div className="text-2xl font-bold text-brand tabular-nums tracking-tight">
            {conversionRate}%
          </div>
          <div className="text-xs text-slate-500">
            Lost: <span className="tabular-nums">{formatCurrency(totalLostRevenue)}</span>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* CREATIVE GOOGLE MAPS ALL-CLIENTS GEOGRAPHIC COMMAND CENTER */}
      {/* ========================================================================= */}
      <AllClientsMap
        leads={filteredLeads}
        onSelectLead={onSelectLead}
        height="440px"
      />

      {/* Chart: Pipeline & Conversion */}
      <div className="card p-6 space-y-5">
        <div className="section-header">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <BarChart3 className="w-4 h-4 text-brand" />
              <h3 className="section-title">Pipeline Value &amp; Win Rate by Rep</h3>
            </div>
            <p className="section-subtitle">Active deal volume (₹ Lakhs) and conversion rates across the sales team.</p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 self-start">
            {(['combined', 'pipeline', 'conversion'] as const).map(metric => (
              <button
                key={metric}
                onClick={() => setActiveChartMetric(metric)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-all cursor-pointer ${
                  activeChartMetric === metric
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-500 hover:text-slate-700'
                }`}
              >
                {metric === 'combined' ? 'Combined' : metric === 'pipeline' ? 'Pipeline' : 'Win Rate'}
              </button>
            ))}
          </div>
        </div>

        {/* Visual Chart Canvas */}
        <div className="h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            {activeChartMetric === 'combined' ? (
              <BarChart
                data={employeePerformanceData}
                margin={{ top: 20, right: 30, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  orientation="left"
                  tick={{ fill: '#475569', fontSize: 12, fontFamily: 'Inter Variable, Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  unit="L"
                  label={{
                    value: 'Pipeline Value (₹ Lakhs)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#64748B',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fill: '#0878F9', fontSize: 12, fontFamily: 'Inter Variable, Inter, sans-serif', fontWeight: 700 }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Win Conversion (%)',
                    angle: 90,
                    position: 'insideRight',
                    fill: '#0878F9',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Tooltip content={<CustomPerformanceTooltip />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: '600' }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="pipelineInLakhs"
                  name="Active Pipeline (₹ Lakhs)"
                  fill="#0F1115"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                />
                <Bar
                  yAxisId="left"
                  dataKey="wonInLakhs"
                  name="Closed Won (₹ Lakhs)"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="winRate"
                  name="Lead Conversion Rate (%)"
                  stroke="#0878F9"
                  strokeWidth={3}
                  dot={{ r: 5, fill: '#0878F9', stroke: '#FFFFFF', strokeWidth: 2 }}
                />
              </BarChart>
            ) : activeChartMetric === 'pipeline' ? (
              <BarChart
                data={employeePerformanceData}
                margin={{ top: 20, right: 30, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 12, fontFamily: 'Inter Variable, Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  unit="L"
                  label={{
                    value: 'Pipeline (₹ Lakhs)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#64748B',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Tooltip content={<CustomPerformanceTooltip />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: '600' }}
                />
                <Bar
                  dataKey="pipelineInLakhs"
                  name="Active Pipeline (₹ Lakhs)"
                  fill="#0F1115"
                  radius={[6, 6, 0, 0]}
                  barSize={40}
                />
                <Bar
                  dataKey="wonInLakhs"
                  name="Closed Won (₹ Lakhs)"
                  fill="#10B981"
                  radius={[6, 6, 0, 0]}
                  barSize={40}
                />
              </BarChart>
            ) : (
              <BarChart
                data={employeePerformanceData}
                margin={{ top: 20, right: 30, left: 10, bottom: 20 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis
                  dataKey="name"
                  tick={{ fill: '#475569', fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  unit="%"
                  tick={{ fill: '#475569', fontSize: 12, fontFamily: 'Inter Variable, Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Conversion Rate (%)',
                    angle: -90,
                    position: 'insideLeft',
                    fill: '#64748B',
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
                <Tooltip content={<CustomPerformanceTooltip />} />
                <Legend
                  verticalAlign="top"
                  align="right"
                  iconType="circle"
                  wrapperStyle={{ paddingBottom: '12px', fontSize: '11px', fontWeight: '600' }}
                />
                <Bar
                  dataKey="winRate"
                  name="Lead Conversion Win Rate (%)"
                  fill="#0878F9"
                  radius={[6, 6, 0, 0]}
                  barSize={44}
                >
                  {employeePerformanceData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.winRate >= 70 ? '#10B981' : entry.winRate >= 40 ? '#F59E0B' : '#DC2626'}
                    />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>

        {/* Performance table */}
        <div className="border-t border-slate-100 overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Sales Representative</th>
                <th>Role</th>
                <th>Active Deals</th>
                <th>Pipeline Value</th>
                <th>Closed Won</th>
                <th className="text-right">Win Rate</th>
              </tr>
            </thead>
            <tbody>
              {employeePerformanceData.map((rep) => (
                <tr key={rep.id}>
                  <td className="font-semibold text-slate-900">{rep.name}</td>
                  <td>
                    <span className={`badge ${rep.role === 'Admin' ? 'badge-red' : 'badge-slate'}`}>
                      {rep.role}
                    </span>
                  </td>
                  <td className="tabular-nums">{rep.activeDeals}</td>
                  <td className="tabular-nums font-semibold">{formatCurrency(rep.pipelineValue)}</td>
                  <td className="tabular-nums font-semibold text-emerald-700">
                    {formatCurrency(rep.wonRevenue)} <span className="text-slate-500 font-normal">({rep.wonDeals})</span>
                  </td>
                  <td className="text-right">
                    <span className={`tabular-nums font-bold ${
                      rep.winRate >= 70 ? 'text-emerald-700' : rep.winRate >= 40 ? 'text-amber-700' : 'text-red-700'
                    }`}>
                      {rep.winRate}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Operational attention */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            label: 'Follow-ups Due Today',
            value: followUpsDueToday,
            desc: "Scheduled for today's outreach",
            icon: Clock,
            iconBg: 'bg-amber-50',
            iconColor: 'text-amber-600',
            valueColor: 'text-slate-900',
          },
          {
            label: 'Overdue Follow-ups',
            value: overdueFollowUps,
            desc: 'Requires immediate check-in',
            icon: AlertCircle,
            iconBg: 'bg-red-50',
            iconColor: 'text-red-600',
            valueColor: overdueFollowUps > 0 ? 'text-red-700' : 'text-slate-900',
          },
          {
            label: 'Upcoming Meetings',
            value: upcomingMeetingsCount,
            desc: 'Scheduled demos & calls',
            icon: Calendar,
            iconBg: 'bg-violet-50',
            iconColor: 'text-violet-600',
            valueColor: 'text-slate-900',
          },
        ].map(item => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="stat-card flex-row items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wide">{item.label}</span>
                <div className={`text-2xl font-bold tabular-nums ${item.valueColor}`}>{item.value}</div>
                <p className="text-xs text-slate-500">{item.desc}</p>
              </div>
              <div className={`w-10 h-10 rounded-xl ${item.iconBg} flex items-center justify-center shrink-0`}>
                <Icon className={`w-5 h-5 ${item.iconColor}`} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Sales Funnel */}
      <div className="card p-6 space-y-4">
        <div className="section-header">
          <div>
            <h3 className="section-title">Sales Conversion Funnel</h3>
            <p className="section-subtitle">Volume and weighted progression from discovery to closed won</p>
          </div>
          <button
            onClick={onOpenPipeline}
            className="text-sm font-medium text-brand hover:text-[#C62828] flex items-center gap-1 cursor-pointer"
          >
            Kanban view <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="space-y-3">
          {funnelStages.map((stg) => {
            const stageLeads = filteredLeads.filter((l) => l.stage === stg.stage);
            const count = stageLeads.length;
            const value = stageLeads.reduce((acc, l) => acc + (l.dealValue || 0), 0);
            const percentage = totalLeads > 0 ? Math.round((count / totalLeads) * 100) : 0;

            return (
              <div key={stg.stage} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-700">{stg.label}</span>
                  <div className="flex items-center gap-4 text-xs">
                    <span className="tabular-nums font-semibold text-slate-700">{formatCurrency(value)}</span>
                    <span className="text-slate-500 tabular-nums w-16 text-right">
                      {count} ({percentage}%)
                    </span>
                  </div>
                </div>
                <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#0F1115] rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(percentage, count > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Real-time Recent Activity Feed */}
      <RecentActivityFeed
        activities={activities}
        leads={leads}
        onSelectLead={onSelectLead}
        maxItems={15}
        title="Command Center Live Activity Stream"
      />

      {/* Automated Morning Daily Brief Modal */}
      <MorningBriefModal
        isOpen={showMorningBriefModal}
        onClose={() => setShowMorningBriefModal(false)}
      />
    </div>
  );
};
