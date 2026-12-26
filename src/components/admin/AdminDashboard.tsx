import React, { useState } from 'react';
import {
  TrendingUp,
  Clock,
  Calendar,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  BarChart3,
  Layers,
  ArrowRight,
  Mail,
  Trophy,
} from 'lucide-react';
import {
  ComposedChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  Cell,
  Line,
} from 'recharts';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/timezone';
import { localDateStr } from '../../utils/dates';
import { PipelineStage } from '../../types';
import { AllClientsMap } from '../dashboard/AllClientsMap';
import { CommandCenterDateExportBar, DateFilterPreset } from '../dashboard/CommandCenterDateExportBar';
import { RecentActivityFeed } from '../dashboard/RecentActivityFeed';
import { MorningBriefModal } from '../common/MorningBriefModal';
import { EmptyState } from '../common/EmptyState';
import { AnimatedNumber } from '../common/AnimatedNumber';
import { stageMeta } from '../../utils/stages';

interface AdminDashboardProps {
  onSelectLead: (leadId: string) => void;
  onOpenPipeline: () => void;
  onOpenTeam: () => void;
  onAddLead?: () => void;
}


const CHART = { pipeline: '#0878F9', won: '#10B981', rate: '#0B1730' };

const PerformanceTooltip: React.FC<any> = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white text-ink p-3 rounded-xl border border-line shadow-[0_12px_32px_rgba(11,23,48,0.16)] text-xs min-w-[210px]">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-line">
        <span className="font-semibold text-sm">{label}</span>
        <span className="text-slate-600">{d.role}</span>
      </div>
      <dl className="space-y-1.5">
        <div className="flex justify-between gap-4"><dt className="text-slate-600">Active pipeline</dt><dd className="font-semibold tabular-nums">{formatCurrency(d.pipelineValue)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-slate-600">Closed won</dt><dd className="font-semibold tabular-nums text-emerald-700">{formatCurrency(d.wonRevenue)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-slate-600">Win rate</dt><dd className="font-semibold tabular-nums text-brand">{d.winRate}%</dd></div>
      </dl>
      <div className="mt-2 pt-2 border-t border-line text-slate-600">{d.wonDeals} won · {d.lostDeals} lost · {d.activeDeals} active</div>
    </div>
  );
};

/** One funnel row. The bar grows in when the page appears. */
const FunnelRow: React.FC<{ label: string; dot: string; count: number; value: number; width: number; share: number; delay: number }> = ({ label, dot, count, value, width, share, delay }) => (
  <li className="grid grid-cols-[7.5rem_1fr_auto] sm:grid-cols-[10.5rem_1fr_auto] items-center gap-x-3 gap-y-0.5">
    <span className="flex items-center gap-2 text-sm font-medium text-slate-700 min-w-0">
      <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
    <div className="h-7 rounded-md bg-slate-100 overflow-hidden" role="img" aria-label={`${label}: ${count} leads`}>
      <div className={`bar-grow h-full rounded-md ${dot}`} style={{ width: `${width}%`, animationDelay: `${delay}ms`, minWidth: count > 0 ? '6px' : 0 }} />
    </div>
    <span className="text-right leading-tight w-24 sm:w-32">
      <span className="block text-sm font-semibold tabular-nums text-ink">
        {count}
        <span className="ml-1.5 text-xs font-normal text-slate-500">{share}%</span>
      </span>
      <span className="block text-xs tabular-nums text-slate-600">{formatCurrency(value)}</span>
    </span>
  </li>
);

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

  const showMoney = activeChartMetric !== 'conversion';
  const showRate = activeChartMetric === 'conversion';
  const noPerformance = employeePerformanceData.every((r) => r.totalLeads === 0);
  const leaderboard = [...employeePerformanceData].sort(
    (a, b) => b.wonRevenue - a.wonRevenue || b.pipelineValue - a.pipelineValue
  );
  const topDeals = [...activeOpportunities].sort((a, b) => (b.dealValue || 0) - (a.dealValue || 0)).slice(0, 5);

  const funnelRaw = funnelStages.map((stg) => {
    const ls = filteredLeads.filter((l) => l.stage === stg.stage);
    return { ...stg, count: ls.length, value: ls.reduce((acc, l) => acc + (l.dealValue || 0), 0), dot: stageMeta(stg.stage).dot };
  });
  const maxCount = Math.max(1, ...funnelRaw.map((f) => f.count));
  const funnelData = funnelRaw.map((f) => ({
    ...f,
    width: Math.round((f.count / maxCount) * 100),
    share: totalLeads > 0 ? Math.round((f.count / totalLeads) * 100) : 0,
  }));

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
          { label: 'Active pipeline', value: <AnimatedNumber value={totalPipelineValue} format={formatCurrency} />, sub: <>Weighted <span className="font-semibold text-ink tabular-nums">{formatCurrency(weightedPipelineValue)}</span></>, icon: TrendingUp, tone: 'bg-blue-50 text-blue-600', accent: 'text-ink' },
          { label: 'Closed won', value: <AnimatedNumber value={totalWonRevenue} format={formatCurrency} />, sub: <>{wonLeads.length} {wonLeads.length === 1 ? 'deal' : 'deals'} won</>, icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600', accent: 'text-emerald-700' },
          { label: 'Active deals', value: <AnimatedNumber value={activeOpportunities.length} />, sub: <>Avg <span className="font-semibold text-ink tabular-nums">{formatCurrency(avgDealValue)}</span></>, icon: Layers, tone: 'bg-slate-100 text-slate-600', accent: 'text-ink' },
          { label: 'Win rate', value: <AnimatedNumber value={conversionRate} format={(n) => `${n}%`} />, sub: <>Lost <span className="tabular-nums">{formatCurrency(totalLostRevenue)}</span></>, icon: ArrowUpRight, tone: 'bg-brand-light text-brand', accent: 'text-brand' },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div key={k.label} className="card lift p-4 flex flex-col gap-1.5">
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

      {/* Where clients are */}
      <AllClientsMap leads={filteredLeads} onSelectLead={onSelectLead} height="420px" />

      {/* Team performance */}
      <section className="card" aria-labelledby="perf-title">
        <div className="p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <h2 id="perf-title" className="section-title">Team performance</h2>
            <p className="section-subtitle">Pipeline value and win rate for each person, {dateFilterPreset === 'ALL_TIME' ? 'across all time' : 'for the selected dates'}.</p>
          </div>
          <div role="group" aria-label="Chart view" className="flex gap-0.5 p-1 bg-slate-100 rounded-lg self-start">
            {([['combined', 'Combined'], ['pipeline', 'Pipeline'], ['conversion', 'Win rate']] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={activeChartMetric === id}
                onClick={() => setActiveChartMetric(id)}
                className={`px-2.5 py-1 text-xs rounded-md cursor-pointer whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${activeChartMetric === id ? 'bg-white text-ink font-semibold shadow-[0_1px_2px_rgba(11,23,48,0.12)]' : 'text-slate-600 font-medium hover:text-ink'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {noPerformance ? (
          <EmptyState compact icon={BarChart3} title="No performance data yet" description="Charts fill in once leads are assigned to your team." />
        ) : (
          <div className="h-72 w-full px-2 sm:px-4" role="img" aria-label="Chart of pipeline value and win rate per sales rep">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={employeePerformanceData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                <XAxis dataKey="name" interval={0} tickFormatter={(n: string) => String(n).split(' ')[0]} tick={{ fill: '#475569', fontSize: 12, fontWeight: 500 }} axisLine={{ stroke: '#CBD5E1' }} tickLine={false} />
                {showMoney && <YAxis yAxisId="money" unit="L" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} width={44} />}
                {(showRate || activeChartMetric === 'combined') && (
                  <YAxis yAxisId="rate" orientation={showMoney ? 'right' : 'left'} domain={[0, 100]} unit="%" tick={{ fill: '#475569', fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
                )}
                <Tooltip content={<PerformanceTooltip />} cursor={{ fill: 'rgba(8,120,249,0.06)' }} />
                <Legend verticalAlign="top" align="right" iconType="circle" wrapperStyle={{ paddingBottom: 12, fontSize: 12 }} />
                {showMoney && <Bar yAxisId="money" dataKey="pipelineInLakhs" name="Active pipeline (₹ lakh)" fill={CHART.pipeline} radius={[6, 6, 0, 0]} maxBarSize={36} />}
                {showMoney && <Bar yAxisId="money" dataKey="wonInLakhs" name="Closed won (₹ lakh)" fill={CHART.won} radius={[6, 6, 0, 0]} maxBarSize={36} />}
                {activeChartMetric === 'combined' && (
                  <Line yAxisId="rate" type="linear" dataKey="winRate" name="Win rate (%)" stroke="none" legendType="circle" isAnimationActive dot={{ r: 6, fill: CHART.rate, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 8, fill: CHART.rate, stroke: '#fff', strokeWidth: 2 }} />
                )}
                {showRate && (
                  <Bar yAxisId="rate" dataKey="winRate" name="Win rate (%)" radius={[6, 6, 0, 0]} maxBarSize={48}>
                    {employeePerformanceData.map((r) => (
                      <Cell key={r.id} fill={r.winRate >= 70 ? '#10B981' : r.winRate >= 40 ? '#F59E0B' : '#DC2626'} />
                    ))}
                  </Bar>
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Leaderboard */}
        <div className="mt-2 border-t border-line">
          <div className="px-5 pt-4 pb-2 flex items-center gap-2 text-sm font-semibold text-ink">
            <Trophy className="w-4 h-4 text-amber-500" aria-hidden="true" /> Leaderboard
            <span className="text-xs font-normal text-slate-600">ranked by closed-won revenue</span>
          </div>
          <div className="overflow-x-auto relative">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 border-y border-line">
                  <th scope="col" className="pl-5 pr-2 py-2 w-10">#</th>
                  <th scope="col" className="px-2 py-2">Rep</th>
                  <th scope="col" className="px-2 py-2 text-right hidden sm:table-cell">Active</th>
                  <th scope="col" className="px-2 py-2 text-right hidden sm:table-cell">Pipeline</th>
                  <th scope="col" className="px-2 py-2 text-right">Closed won</th>
                  <th scope="col" className="pl-2 pr-5 py-2 w-36 sm:w-44">Win rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {leaderboard.map((rep, i) => (
                  <tr key={rep.id} className="hover:bg-slate-50/70">
                    <td className="pl-5 pr-2 py-3 text-slate-600 tabular-nums">{i + 1}</td>
                    <td className="px-2 py-3">
                      <span className="inline-flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-full bg-brand-light text-brand text-xs font-bold flex items-center justify-center shrink-0" aria-hidden="true">{rep.name.charAt(0).toUpperCase()}</span>
                        <span>
                          <span className="block font-medium text-ink leading-tight">{rep.name}</span>
                          <span className="block text-xs text-slate-600">{rep.role}</span>
                        </span>
                      </span>
                    </td>
                    <td className="px-2 py-3 text-right tabular-nums hidden sm:table-cell">{rep.activeDeals}</td>
                    <td className="px-2 py-3 text-right tabular-nums font-medium hidden sm:table-cell">{formatCurrency(rep.pipelineValue)}</td>
                    <td className="px-2 py-3 text-right tabular-nums font-semibold text-emerald-700">
                      {formatCurrency(rep.wonRevenue)} <span className="text-slate-500 font-normal">({rep.wonDeals})</span>
                    </td>
                    <td className="pl-2 pr-5 py-3">
                      <span className="flex items-center gap-2">
                        <span className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden" aria-hidden="true">
                          <span className={`bar-grow block h-full rounded-full ${rep.winRate >= 70 ? 'bg-emerald-500' : rep.winRate >= 40 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${rep.winRate}%` }} />
                        </span>
                        <span className="w-9 text-right text-xs font-semibold tabular-nums text-ink">{rep.winRate}%</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Funnel + top deals | activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5 items-start">
        <div className="lg:col-span-3 min-w-0 space-y-6">
          <section className="card p-5" aria-labelledby="funnel-title">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <h2 id="funnel-title" className="section-title">Sales funnel</h2>
                <p className="section-subtitle">Where your leads are right now. The small % is each stage's share of all leads.</p>
              </div>
              <button type="button" onClick={onOpenPipeline} className="text-sm font-medium text-brand hover:text-brand-dark flex items-center gap-1 cursor-pointer shrink-0">
                Open board <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
            {totalLeads === 0 ? (
              <EmptyState compact icon={Layers} title="No leads in this view" description="Change the date range or lead scope above." />
            ) : (
              <>
                <ol className="space-y-2.5">
                  {funnelData.map((f, i) => (
                    <FunnelRow key={f.stage} label={f.label} dot={f.dot} count={f.count} value={f.value} width={f.width} share={f.share} delay={120 + i * 70} />
                  ))}
                </ol>
                <p className="mt-4 pt-3 border-t border-line text-sm text-slate-600">
                  <strong className="text-ink font-semibold">{wonLeads.length}</strong> of <strong className="text-ink font-semibold">{totalLeads}</strong> leads ({totalLeads ? Math.round((wonLeads.length / totalLeads) * 100) : 0}%) have been won.
                </p>
              </>
            )}
          </section>

          <section className="card" aria-labelledby="top-deals-title">
            <div className="px-5 pt-5 pb-2">
              <h2 id="top-deals-title" className="section-title">Biggest open deals</h2>
              <p className="section-subtitle">The five open opportunities worth the most.</p>
            </div>
            {topDeals.length === 0 ? (
              <EmptyState compact icon={TrendingUp} title="No open deals" description="Open deals show up here once you have leads in progress." />
            ) : (
              <ul className="divide-y divide-line">
                {topDeals.map((l) => {
                  const st = stageMeta(l.stage);
                  return (
                    <li key={l.id}>
                      <button type="button" onClick={() => onSelectLead(l.id)} className="w-full flex items-center gap-3 px-5 py-3 text-left cursor-pointer hover:bg-slate-50 focus-visible:outline-none focus-visible:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand">
                        <span className="w-9 h-9 rounded-lg bg-slate-100 text-slate-700 text-sm font-bold flex items-center justify-center shrink-0" aria-hidden="true">{(l.company || '?').charAt(0).toUpperCase()}</span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-ink truncate">{l.company}</span>
                          <span className="block text-xs text-slate-600 truncate">{l.name}{l.city ? ` · ${l.city}` : ''} · {l.ownerName}</span>
                        </span>
                        <span className="text-right shrink-0">
                          <span className="block text-sm font-semibold tabular-nums text-ink">{formatCurrency(l.dealValue, l.currency)}</span>
                          <span className={`inline-flex items-center gap-1 text-xs font-medium rounded-full px-1.5 py-0.5 ${st.tint}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} aria-hidden="true" />{st.label}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <div className="lg:col-span-2 min-w-0">
          <RecentActivityFeed
            activities={activities}
            leads={leads}
            onSelectLead={onSelectLead}
            maxItems={8}
            title="Recent activity"
          />
        </div>
      </div>

      {/* Automated Morning Daily Brief Modal */}
      <MorningBriefModal
        isOpen={showMorningBriefModal}
        onClose={() => setShowMorningBriefModal(false)}
      />
    </div>
  );
};
