import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Building2,
  Kanban,
  CalendarDays,
  Clock,
  Users,
  ShieldCheck,
  Settings2,
  Search,
  Menu,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { useAuth } from '../../contexts/AuthContext';
import { useCRMData } from '../../contexts/CRMDataContext';
import { NotificationCenter } from './NotificationCenter';
import { SideNav, AccountPanel, NavGroup } from './SideNav';
import { UserAvatar } from '../common/UserAvatar';
import { GlobalSearchModal } from '../common/GlobalSearchModal';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import { localDateStr } from '../../utils/dates';

interface AppShellProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenAddLead: () => void;
  onSelectLead?: (leadId: string) => void;
  /** Changes when the page changes, so the page entrance animation replays */
  pageKey?: string;
  children: React.ReactNode;
}

const COLLAPSE_KEY = 'ston.sidebar.collapsed';

export const AppShell: React.FC<AppShellProps> = ({
  currentView,
  onNavigate,
  onOpenAddLead,
  onSelectLead,
  pageKey,
  children,
}) => {
  const { currentUser, isAdmin, users, pendingUsers, switchUser, logout, canImpersonate } = useAuth();
  const { accessibleLeads, accessibleFollowUps, accessibleMeetings } = useCRMData();

  // Nav badges: follow-ups due today or overdue; sign-up requests waiting for an admin
  const dueFollowUps = accessibleFollowUps.filter(
    (f) => f.status === 'PENDING' && f.dueDate <= localDateStr()
  ).length;
  const badges: Record<string, number> = {
    followups: dueFollowUps,
    ...(isAdmin ? { team: pendingUsers?.length ?? 0 } : {}),
  };

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; }
  });
  const toggleCollapsed = () => setCollapsed((c) => {
    const next = !c;
    try { localStorage.setItem(COLLAPSE_KEY, next ? '1' : '0'); } catch { /* storage unavailable */ }
    return next;
  });

  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!profileOpen) return;
    const down = (e: MouseEvent) => { if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setProfileOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [profileOpen]);

  const drawerRef = useRef<HTMLDivElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const activeUser = currentUser || users[0];

  // Drawer: Escape closes, Tab stays inside, page behind does not scroll, focus returns to the menu button
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    drawerRef.current?.querySelector<HTMLElement>('[data-autofocus]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setMobileMenuOpen(false); return; }
      if (e.key !== 'Tab' || !drawerRef.current) return;
      const f = Array.from(drawerRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled])'));
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const btn = menuButtonRef.current;
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKey);
      btn?.focus();
    };
  }, [mobileMenuOpen]);

  // ⌘K shortcut
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowGlobalSearch((open) => !open);
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const adminNav: NavGroup[] = [
    { group: 'Overview', items: [
      { id: 'dashboard', label: 'Command Center', icon: LayoutDashboard },
    ]},
    { group: 'Sales', items: [
      { id: 'leads', label: 'All Leads', icon: Building2 },
      { id: 'pipeline', label: 'Sales Pipeline', icon: Kanban },
      { id: 'meetings', label: 'Meetings & Demos', icon: CalendarDays },
      { id: 'followups', label: 'Follow-ups', icon: Clock },
    ]},
    { group: 'Administration', items: [
      { id: 'team', label: 'Team & Credentials', icon: Users },
      { id: 'integrations', label: 'Settings', icon: Settings2 },
      { id: 'audit', label: 'Security & Audit', icon: ShieldCheck },
    ]},
  ];

  const repNav: NavGroup[] = [
    { group: 'Overview', items: [
      { id: 'dashboard', label: 'My Cockpit', icon: LayoutDashboard },
    ]},
    { group: 'My Work', items: [
      { id: 'leads', label: 'My Leads', icon: Building2 },
      { id: 'pipeline', label: 'My Pipeline', icon: Kanban },
      { id: 'meetings', label: 'My Meetings', icon: CalendarDays },
      { id: 'followups', label: 'My Follow-ups', icon: Clock },
    ]},
  ];

  const navGroups = isAdmin ? adminNav : repNav;
  const shared = {
    groups: navGroups,
    currentView,
    onNavigate,
    badges,
    onOpenAddLead,
    user: activeUser,
    isAdmin,
    users,
    canImpersonate,
    switchUser,
    logout,
    onChangePassword: () => setShowChangePassword(true),
  };

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg-page)' }}>
      <a
        href="#main-content"
        onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] btn btn-primary btn-sm"
      >
        Skip to content
      </a>

      {/* Desktop sidebar (collapsible) */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen border-r border-line transition-[width] duration-200 ${collapsed ? 'w-[4.5rem]' : 'w-60'}`}
      >
        <SideNav variant="rail" collapsed={collapsed} onToggleCollapsed={toggleCollapsed} {...shared} />
      </aside>

      {/* Phone drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-40">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px] animate-in fade-in duration-150" onClick={() => setMobileMenuOpen(false)} aria-hidden="true" />
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute left-0 top-0 bottom-0 w-[19rem] max-w-[85vw] shadow-2xl animate-in slide-in-from-left duration-200"
          >
            <SideNav variant="drawer" onClose={() => setMobileMenuOpen(false)} {...shared} />
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar: search, notifications and the profile menu. */}
        <header className="h-14 bg-white border-b border-line px-4 sm:px-6 flex items-center gap-3 sticky top-0 z-20">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
            aria-haspopup="dialog"
            className="md:hidden btn btn-ghost btn-sm p-1.5"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
          <div className="md:hidden">
            <Logo size="sm" variant="horizontal" />
          </div>

          <button
            type="button"
            onClick={() => setShowGlobalSearch(true)}
            className="hidden sm:flex w-full max-w-md items-center gap-2 px-3 h-9 rounded-lg border border-line bg-slate-50 text-slate-600 text-sm hover:border-slate-300 hover:bg-white transition-colors cursor-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span className="flex-1 text-left">Search leads, follow-ups, meetings, team…</span>
            <kbd className="text-xs tabular-nums text-slate-600 bg-white border border-line rounded px-1.5">{/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K'}</kbd>
          </button>

          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowGlobalSearch(true)}
              aria-label="Search"
              className="sm:hidden btn btn-ghost btn-sm p-1.5"
            >
              <Search className="w-[18px] h-[18px]" aria-hidden="true" />
            </button>
            <NotificationCenter onNavigate={onNavigate} />

            {/* Profile */}
            <div ref={profileRef} className="relative ml-1">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                aria-label="Profile menu"
                aria-haspopup="true"
                aria-expanded={profileOpen}
                className={`flex items-center gap-2 rounded-lg p-1 cursor-pointer hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${profileOpen ? 'bg-slate-100' : ''}`}
              >
                <UserAvatar user={activeUser} size="sm" />
                <span className="hidden lg:block text-left leading-tight pr-1">
                  <span className="block text-sm font-semibold text-ink">{activeUser.name}</span>
                  <span className="block text-xs text-slate-600">{activeUser.role === 'ADMIN' ? 'Administrator' : 'Sales executive'}</span>
                </span>
              </button>
              {profileOpen && (
                <AccountPanel
                  user={activeUser} isAdmin={isAdmin} users={users} canImpersonate={canImpersonate}
                  switchUser={switchUser} logout={logout}
                  onChangePassword={() => setShowChangePassword(true)}
                  onDone={() => setProfileOpen(false)}
                  className="top-full mt-2 right-0 w-72 max-w-[calc(100vw-1.5rem)]"
                />
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto outline-none">
          <div key={pageKey ?? currentView} className="page-enter">{children}</div>
        </main>
      </div>

      {(showChangePassword || currentUser?.mustChangePassword) && (
        <ChangePasswordModal
          forced={!!currentUser?.mustChangePassword}
          onClose={() => setShowChangePassword(false)}
        />
      )}

      {/* Global Search */}
      <GlobalSearchModal
        isOpen={showGlobalSearch}
        onClose={() => setShowGlobalSearch(false)}
        leads={accessibleLeads}
        followUps={accessibleFollowUps}
        meetings={accessibleMeetings}
        teamMembers={users}
        isAdmin={isAdmin}
        onSelectLead={(leadId) => {
          if (onSelectLead) {
            onSelectLead(leadId);
          } else {
            onNavigate('leads');
          }
          setShowGlobalSearch(false);
        }}
        onOpenAddLead={() => { onOpenAddLead(); setShowGlobalSearch(false); }}
        pages={navGroups.flatMap((g) => g.items)}
        onNavigate={onNavigate}
      />
    </div>
  );
};
