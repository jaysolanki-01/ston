import React, { useEffect, useRef, useState } from 'react';
import { KeyRound, X } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';

interface Props {
  /** When true the user cannot dismiss the dialog (temporary password must be replaced). */
  forced?: boolean;
  onClose: () => void;
}

export const ChangePasswordModal: React.FC<Props> = ({ forced = false, onClose }) => {
  const { changePassword, logout } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const firstRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    firstRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !forced) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [forced, onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next !== confirm) { setError('New passwords do not match.'); return; }
    setBusy(true);
    const res = await changePassword(current, next);
    setBusy(false);
    if (!res.success) { setError(res.error || 'Could not change password.'); return; }
    setDone(true);
    setTimeout(onClose, 1200);
  };

  return (
    <div className="modal-backdrop">
      <div role="dialog" aria-modal="true" aria-labelledby="cp-title" className="modal max-w-md">
        <div className="modal-header">
          <h2 id="cp-title" className="text-base font-bold text-ink flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-brand" aria-hidden="true" />
            {forced ? 'Choose a new password' : 'Change password'}
          </h2>
          {!forced && (
            <button onClick={onClose} aria-label="Close" className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer">
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <form onSubmit={submit}>
          <div className="modal-body space-y-3">
            {forced && (
              <p className="text-sm text-slate-700">
                You signed in with a temporary password. Set your own password to continue.
              </p>
            )}
            {error && <div role="alert" className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>}
            {done && <div role="status" className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">Password updated.</div>}
            <div>
              <label htmlFor="cp-current" className="label-sm">{forced ? 'Temporary password' : 'Current password'}</label>
              <input id="cp-current" ref={firstRef} type="password" required autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} className="input" />
            </div>
            <div>
              <label htmlFor="cp-new" className="label-sm">New password</label>
              <input id="cp-new" type="password" required minLength={8} autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="8+ chars, letters & numbers" className="input" />
            </div>
            <div>
              <label htmlFor="cp-confirm" className="label-sm">Confirm new password</label>
              <input id="cp-confirm" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="input" />
            </div>
          </div>
          <div className="modal-footer">
            {forced && (
              <button type="button" onClick={logout} className="btn btn-ghost btn-md">Sign out</button>
            )}
            {!forced && (
              <button type="button" onClick={onClose} className="btn btn-secondary btn-md">Cancel</button>
            )}
            <button type="submit" disabled={busy || done} className="btn btn-primary btn-md">
              {busy ? 'Saving…' : 'Update password'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
