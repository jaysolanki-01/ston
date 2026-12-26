import React from 'react';
import { RefreshCw } from 'lucide-react';

const RELOAD_KEY = 'ston.reloaded-after-error';

/** A page file that no longer exists on the server: happens to tabs left open across a new deployment. */
export const isStaleBuildError = (e: unknown): boolean =>
  /dynamically imported module|importing a module script failed|ChunkLoadError|Loading chunk .* failed|error loading dynamically/i.test(
    String((e as { message?: string })?.message ?? e)
  );

/** Reload once to pick up the new deployment. Returns false if we already tried in the last 15 s (prevents a loop). */
export const reloadForNewVersion = (): boolean => {
  const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
  if (Date.now() - last < 15_000) return false;
  sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  window.location.reload();
  return true;
};

interface State { error: Error | null }

/**
 * Catches render crashes so users never see a blank screen:
 *  - stale page file after a deploy  -> reloads by itself
 *  - anything else                   -> friendly message with a reload button
 */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error('[ui] render error', error);
    if (isStaleBuildError(error)) reloadForNewVersion();
  }

  render() {
    if (!this.state.error) return this.props.children;
    const stale = isStaleBuildError(this.state.error);
    return (
      <div role="alert" className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-3">
          <div className="mx-auto w-11 h-11 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
            <RefreshCw className="w-5 h-5" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-ink">{stale ? 'A new version is available' : 'Something went wrong'}</h2>
          <p className="text-sm text-slate-600">
            {stale
              ? 'STON was just updated. Reload to continue where you left off.'
              : 'This page hit an unexpected problem. Reloading usually fixes it.'}
          </p>
          <button type="button" className="btn btn-primary btn-md" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
