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
  onAddLead?: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  onSelectLead,
  onOpenPipeline,
  onOpenTeam,
  onAddLead,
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
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="page-title">Command Center</h1>
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="Live" aria-label="Live data" />
          </div>
          <p className="page-description">Pipeline, revenue and team performance at a glance.</p>
        </div>
        <button type="button" onClick={() => setShowMorningBriefModal(true)} className="btn btn-secondary btn-md self-start sm:self-auto">
          <Mail className="w-4 h-4" aria-hidden="true" />
          Morning Brief
        </button>
      </div>

      {leads.length === 0 && (
        <section aria-labelledby="getting-started" className="card p-5 sm:p-6 border-brand/30 bg-gradient-to-br from-brand-light/70 to-white">
          <h2 id="getting-started" className="text-lg font-semibold text-ink">Welcome to STON — let’s get set up</h2>
          <p className="mt-1 text-sm text-slate-600">Your workspace is empty. These three steps get your team selling:</p>
          <ol className="mt-4 grid gap-3 md:grid-cols-3">
            {[
              { n: 1, title: 'Invite your team', text: 'Create accounts for your sales reps.', label: 'Open Team', onClick: onOpenTeam, done: users.length > 1 },
              { n: 2, title: 'Add your first lead', text: 'Log a prospect with their contact and deal value.', label: 'Add lead', onClick: onAddLead, done: false },
              { n: 3, title: 'Work the pipeline', text: 'Drag deals through stages as they progress.', label: 'Open pipeline', onClick: onOpenPipeline, done: false },
            ].map((step) => (
              <li key={step.n} className="rounded-xl border border-line bg-white p-4 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${step.done ? 'bg-emerald-500 text-white' : 'bg-brand-light text-brand'}`}>
                    {step.done ? <CheckCircle2 className="w-4 h-4" aria-label="Done" /> : step.n}
                  </span>
                  <span className="text-sm font-semibold text-ink">{step.title}</span>
                </div>
                <p className="text-xs text-slate-600 flex-1">{step.text}</p>
                {step.onClick && (
                  <button type="button" onClick={step.onClick} className="btn btn-secondary btn-sm self-start">{step.label}</button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Needs attention */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { label: 'Overdue follow-ups', value: overdueFollowUps, icon: AlertCircle, hot: overdueFollowUps > 0, tone: 'bg-red-50 text-red-600' },
          { label: 'Follow-ups due today', value: followUpsDueToday, icon: Clock, hot: false, tone: 'bg-amber-50 text-amber-600' },
          { label: 'Upcoming meetings', value: upcomingMeetingsCount, icon: Calendar, hot: false, tone: 'bg-violet-50 text-violet-600' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className={`flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 rounded-xl border px-3 sm:px-4 py-2.5 sm:py-3 bg-white ${item.hot ? 'border-red-200' : 'border-line'}`}>
              <span className={`hidden sm:flex w-9 h-9 rounded-lg items-center justify-center shrink-0 ${item.tone}`}>
                <Icon className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className={`text-2xl font-bold tabular-nums ${item.hot ? 'text-red-700' : 'text-ink'}`}>{item.value}</span>
              <span className="text-xs sm:text-sm text-slate-600 leading-tight">{item.label}</span>
            </div>
          );
        })}
      </div>

      {/* Filters: scope + date range + export in one toolbar */}
      <CommandCenterDateExportBar
        leads={filteredLeads}
        onDateRangeChange={handleDateRangeChange}
        filteredCount={filteredLeads.length}
        totalCount={leads.length}
        scopeControls={
          <div role="group" aria-label="Lead scope" className="flex items-center gap-0.5 p-1 bg-slate-100 rounded-lg">
            {(['ALL', 'MY_LEADS'] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                aria-pressed={adminLeadFilter === opt}
                onClick={() => setAdminLeadFilter(opt)}
                className={`px-2.5 py-1 text-xs rounded-md transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  adminLeadFilter === opt ? 'bg-white text-ink font-semibold shadow-[0_1px_2px_rgba(11,23,48,0.12)]' : 'text-slate-600 font-medium hover:text-ink'
                }`}
              >
                {opt === 'ALL' ? 'All leads' : 'My leads'}
              </button>
            ))}
            <label className="sr-only" htmlFor="cc-rep">Filter by rep</label>
            <select
              id="cc-rep"
              value={adminLeadFilter.startsWith('user-') && adminLeadFilter !== 'MY_LEADS' ? adminLeadFilter : ''}
              onChange={(e) => { if (e.target.value) setAdminLeadFilter(e.target.value); }}
              className={`text-xs px-2 py-1 rounded-md outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-brand ${
                adminLeadFilter !== 'ALL' && adminLeadFilter !== 'MY_LEADS' ? 'bg-white text-ink font-semibold shadow-[0_1px_2px_rgba(11,23,48,0.12)]' : 'bg-transparent text-slate-600 font-medium'
              }`}
            >
              <option value="">By rep…</option>
              {users.filter((u) => u.id !== 'user-admin').map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        }
      />

      {/* KPI cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Active pipeline', value: formatCurrency(totalPipelineValue), sub: <>Weighted <span className="font-semibold text-ink tabular-nums">{formatCurrency(weightedPipelineValue)}</span></>, icon: TrendingUp, tone: 'bg-blue-50 text-blue-600', accent: 'text-ink' },
          { label: 'Closed won', value: formatCurrency(totalWonRevenue), sub: <>{wonLeads.length} {wonLeads.length === 1 ? 'deal' : 'deals'} won</>, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600', accent: 'text-emerald-700' },
          { label: 'Active deals', value: String(activeOpportunities.length), sub: <>Avg <span className="font-semibold text-ink tabular-nums">{formatCurrency(avgDealValue)}</span></>, icon: Layers, tone: 'bg-slate-100 text-slate-600', accent: 'text-ink' },
          { label: 'Win rate', value: `${conversionRate}%`, sub: <>Lost <span className="tabular-nums">{formatCurrency(totalLostRevenue)}</span></>, icon: ArrowUpRight, tone: 'bg-brand-light text-brand', accent: 'text-brand' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card p-4 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">{k.label}</span>
                <span className={`w-8 h-8 rounded-lg flex items-center justify-center ${k.tone}`}>
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </span>
              </div>
              <div className={`text-2xl font-bold tabular-nums tracking-tight ${k.accent}`}>{k.value}</div>
              <div className="text-xs text-slate-600">{k.sub}</div>
            </div>
          );
        })}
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
                    className="h-full bg-brand rounded-full transition-all duration-500"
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
