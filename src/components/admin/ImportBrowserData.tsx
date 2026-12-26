import React, { useMemo, useState } from 'react';
import { Database, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { isSupabaseEnabled } from '../../lib/supabase';
import { buildPlan, readSnapshot, runImport } from '../../lib/importLocalData';

const LABELS: [keyof ReturnType<typeof countsOf>, string][] = [
  ['leads', 'Leads'], ['followUps', 'Follow-ups'], ['meetings', 'Meetings'],
  ['activities', 'Activities'], ['pricing', 'Pricing entries'], ['notifications', 'Notifications'], ['auditLogs', 'Audit entries'],
];
const countsOf = (p: ReturnType<typeof buildPlan>) => p.counts;

/** Admin-only, Supabase mode only: moves data that was saved in THIS browser by the old version into the shared database. */
export const ImportBrowserData: React.FC = () => {
  const { currentUser, users, isAdmin } = useAuth();
  const [skipDemo, setSkipDemo] = useState(true);
  const [state, setState] = useState<'idle' | 'working' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const snap = useMemo(() => readSnapshot(), []);
  const plan = useMemo(
    () => (currentUser ? buildPlan(snap, users, currentUser, skipDemo) : null),
    [snap, users, currentUser, skipDemo]
  );

  if (!isSupabaseEnabled || !isAdmin || !plan) return null;
  const total = Object.values(plan.counts).reduce((a, b) => a + b, 0);
  const hasOld = snap.leads.length + snap.followUps.length + snap.meetings.length > 0;

  const run = async () => {
    setState('working'); setMessage('');
    try {
      await runImport(plan);
      setState('done');
      setMessage('Import finished. Reloading to show your data…');
      setTimeout(() => window.location.reload(), 1500);
    } catch (e) {
      setState('error');
      setMessage(e instanceof Error ? e.message : 'Import failed.');
    }
  };

  return (
    <div className="bg-white p-6 rounded-2xl border border-slate-200/90 shadow-2xs space-y-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0"><Database className="w-4 h-4" aria-hidden="true" /></div>
        <div>
          <h3 className="text-sm font-bold text-slate-900">Import data saved in this browser</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            Copies leads, follow-ups, meetings and history that the old version kept in this browser into the shared database.
            Each lead goes to the team member with the same email; anything else is assigned to you. Safe to run twice: nothing is duplicated.
          </p>
        </div>
      </div>

      {!hasOld ? (
        <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
          No old data found in this browser. If you used the old version somewhere else, open this page from that browser.
        </p>
      ) : (
        <>
          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={skipDemo} onChange={(e) => setSkipDemo(e.target.checked)} className="accent-[#0878F9]" />
            Skip the built-in demo samples (Apex Logistics, Zenith Health, …)
          </label>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LABELS.map(([k, label]) => (
              <div key={k} className="rounded-lg bg-slate-50 border border-slate-100 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wide text-slate-500">{label}</dt>
                <dd className="text-base font-bold text-slate-900 tabular-nums">{plan.counts[k]}</dd>
              </div>
            ))}
          </dl>
          {plan.unmappedOwners > 0 && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-3 flex gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              {plan.unmappedOwners} item(s) belong to people with no account yet. They will be assigned to you. Create their accounts first if you want them matched.
            </p>
          )}
          <button type="button" className="btn-primary" disabled={state === 'working' || total === 0} onClick={run}>
            {state === 'working' ? 'Importing…' : `Import ${total} item${total === 1 ? '' : 's'}`}
          </button>
        </>
      )}

      {state === 'done' && (
        <p className="text-xs text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg p-3 flex gap-2" role="status">
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />{message}
        </p>
      )}
      {state === 'error' && (
        <p className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg p-3" role="alert">{message}</p>
      )}
    </div>
  );
};
