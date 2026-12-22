import { LeadPriority, PipelineStage } from '../types';

export interface StageMeta {
  key: PipelineStage;
  label: string;
  dot: string;   // solid colour for dots / bars
  tint: string;  // light background for chips
}

/** Single source of truth for pipeline stages (list, board, drawer, dashboards). */
export const STAGES: StageMeta[] = [
  { key: 'NEW', label: 'New', dot: 'bg-slate-400', tint: 'bg-slate-100 text-slate-700' },
  { key: 'CONTACTED', label: 'Contacted', dot: 'bg-sky-500', tint: 'bg-sky-50 text-sky-700' },
  { key: 'QUALIFIED', label: 'Qualified', dot: 'bg-blue-500', tint: 'bg-blue-50 text-blue-700' },
  { key: 'MEETING_SCHEDULED', label: 'Meeting', dot: 'bg-indigo-500', tint: 'bg-indigo-50 text-indigo-700' },
  { key: 'PROPOSAL_SENT', label: 'Proposal', dot: 'bg-violet-500', tint: 'bg-violet-50 text-violet-700' },
  { key: 'NEGOTIATION', label: 'Negotiation', dot: 'bg-amber-500', tint: 'bg-amber-50 text-amber-800' },
  { key: 'WON', label: 'Won', dot: 'bg-emerald-500', tint: 'bg-emerald-50 text-emerald-700' },
  { key: 'LOST', label: 'Lost', dot: 'bg-red-500', tint: 'bg-red-50 text-red-700' },
];

export const stageMeta = (key: PipelineStage): StageMeta =>
  STAGES.find((s) => s.key === key) ?? STAGES[0];

export const PRIORITY_RANK: Record<LeadPriority, number> = { URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };

export const priorityBadge = (p: LeadPriority): string =>
  ({ URGENT: 'badge-red', HIGH: 'badge-amber', MEDIUM: 'badge-blue', LOW: 'badge-slate' }[p]);
