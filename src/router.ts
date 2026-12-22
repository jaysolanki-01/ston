import { useCallback, useEffect, useState } from 'react';

/**
 * Tiny hash router: #/leads, #/leads/<id>, #/pipeline ...
 * Hash URLs need no server rewrites, so refresh, back/forward and
 * shareable links work on any static host (Vercel, Firebase, etc.).
 */
export interface Route {
  view: string;
  leadId: string | null;
}

const VALID_VIEWS = [
  'dashboard',
  'leads',
  'pipeline',
  'meetings',
  'followups',
  'team',
  'integrations',
  'audit',
];

function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const view = VALID_VIEWS.includes(parts[0]) ? parts[0] : 'dashboard';
  const leadId = view === 'leads' && parts[1] ? decodeURIComponent(parts[1]) : null;
  return { view, leadId };
}

export function toHash(view: string, leadId?: string | null): string {
  return leadId ? `#/leads/${encodeURIComponent(leadId)}` : `#/${view}`;
}

export function useHashRoute() {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash));

  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const navigate = useCallback((view: string, leadId?: string | null) => {
    window.location.hash = toHash(view, leadId);
  }, []);

  return { route, navigate };
}
