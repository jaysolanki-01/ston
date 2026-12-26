import React from 'react';
import type { LucideIcon } from 'lucide-react';

type Tone = 'brand' | 'green' | 'amber' | 'slate';

const TONES: Record<Tone, string> = {
  brand: 'bg-brand-light text-brand',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
  slate: 'bg-slate-100 text-slate-500',
};

export interface EmptyAction {
  label: string;
  onClick: () => void;
  icon?: LucideIcon;
}

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  tone?: Tone;
  action?: EmptyAction;
  secondary?: EmptyAction;
  /** Tighter spacing for use inside tables, panels and drawers. */
  compact?: boolean;
}

/** One empty state for the whole app: icon, what is missing, why it is fine, and the next step. */
export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  tone = 'slate',
  action,
  secondary,
  compact = false,
}) => {
  const ActionIcon = action?.icon;
  const SecondaryIcon = secondary?.icon;
  return (
    <div className={`flex flex-col items-center text-center ${compact ? 'py-8 px-4' : 'py-14 px-6'}`}>
      <div className={`${compact ? 'w-10 h-10' : 'w-14 h-14'} rounded-2xl flex items-center justify-center mb-4 ${TONES[tone]}`}>
        <Icon className={compact ? 'w-5 h-5' : 'w-6 h-6'} aria-hidden="true" />
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 text-sm text-slate-600 max-w-sm">{description}</p>}
      {(action || secondary) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {action && (
            <button type="button" onClick={action.onClick} className="btn btn-primary btn-md">
              {ActionIcon && <ActionIcon className="w-4 h-4" aria-hidden="true" />}
              {action.label}
            </button>
          )}
          {secondary && (
            <button type="button" onClick={secondary.onClick} className="btn btn-secondary btn-md">
              {SecondaryIcon && <SecondaryIcon className="w-4 h-4" aria-hidden="true" />}
              {secondary.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
};
