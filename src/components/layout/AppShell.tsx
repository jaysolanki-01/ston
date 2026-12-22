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
  Bell,
  Search,
  Plus,
  LogOut,
  ChevronDown,
  Menu,
  X,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Info,
  Calendar,
  ChevronRight,
  KeyRound,
} from 'lucide-react';
import { SarvopayaLogo } from '../common/SarvopayaLogo';
import { UserAvatar } from '../common/UserAvatar';
import { useAuth } from '../../contexts/AuthContext';
import { useCRMData } from '../../contexts/CRMDataContext';
import { GlobalSearchModal } from '../common/GlobalSearchModal';
import { ChangePasswordModal } from '../auth/ChangePasswordModal';
import { toHash } from '../../router';
import { localDateStr } from '../../utils/dates';

interface AppShellProps {
  currentView: string;
  onNavigate: (view: string) => void;
  onOpenAddLead: () => void;
  onSelectLead?: (leadId: string) => void;
  children: React.ReactNode;
}

const VIEW_META: Record<string, { title: string; description: string }> = {
  dashboard: { title: 'Dashboard', description: 'Your sales command center' },
  leads: { title: 'Leads', description: 'All client opportunities' },
  pipeline: { title: 'Sales Pipeline', description: 'Kanban stage overview' },
  meetings: { title: 'Meetings & Demos', description: 'Scheduled client interactions' },
  followups: { title: 'Follow-ups', description: 'Pending follow-up actions' },
  team: { title: 'Team & Credentials', description: 'Manage users and access' },
  integrations: { title: 'Discord & Integrations', description: 'Webhook and system connections' },
  audit: { title: 'Security & Audit', description: 'Activity logs and audit trail' },
};

function NotifIcon({ type }: { type: string }) {
  if (type === 'DEAL_WON') return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
  if (type === 'MEETING') return <Calendar className="w-4 h-4 text-blue-500" />;
  if (type === 'FOLLOW_UP') return <Clock className="w-4 h-4 text-amber-500" />;
  if (type === 'APPROVAL') return <AlertCircle className="w-4 h-4 text-orange-500" />;
  return <Info className="w-4 h-4 text-slate-500" />;
}

export const AppShell: React.FC<AppShellProps> = ({
  currentView,
  onNavigate,
  onOpenAddLead,
  onSelectLead,
  children,
}) => {
  const { currentUser, isAdmin, users, switchUser, logout, canImpersonate } = useAuth();
  const { unreadCount, notifications, markNotificationRead, accessibleLeads, accessibleFollowUps } = useCRMData();

  // Nav badge: pending follow-ups due today or overdue
  const dueFollowUps = accessibleFollowUps.filter(
    (f) => f.status === 'PENDING' && f.dueDate <= localDateStr()
  ).length;
  const badges: Record<string, number> = { followups: dueFollowUps };

  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showGlobalSearch, setShowGlobalSearch] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);

  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const activeUser = currentUser || users[0];

  // Close dropdowns on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // Escape closes open menus
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNotifications(false);
        setShowUserMenu(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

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

  // Admin nav
  const adminNav = [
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
      { id: 'integrations', label: 'Integrations', icon: Settings2 },
      { id: 'audit', label: 'Security & Audit', icon: ShieldCheck },
    ]},
  ];

  // Rep nav
  const repNav = [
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
  const flatNav = navGroups.flatMap(g => g.items);

  const viewMeta = VIEW_META[currentView] || { title: currentView, description: '' };

  return (
    <div className="min-h-screen flex" style={{ background: 'var(--bg-page)' }}>
      <a
        href="#main-content"
        onClick={(e) => { e.preventDefault(); document.getElementById('main-content')?.focus(); }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] btn btn-primary btn-sm"
      >
        Skip to content
      </a>

      {/* ═══ DESKTOP SIDEBAR ═══ */}
      <aside
        className="hidden md:flex w-56 flex-col shrink-0 sticky top-0 h-screen"
        style={{ background: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)' }}
      >
        {/* Logo */}
        <div className="h-14 flex items-center px-4 shrink-0" style={{ borderBottom: '1px solid var(--sidebar-border)' }}>
          <SarvopayaLogo size="sm" className="max-w-[140px]" />
        </div>

        {/* Create Lead CTA */}
        <div className="p-3 shrink-0">
          <button
            onClick={onOpenAddLead}
            className="btn btn-primary btn-md w-full text-xs font-semibold"
          >
            <Plus className="w-3.5 h-3.5" />
            New Lead
          </button>
        </div>

        {/* Navigation */}
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 pb-2 space-y-4">
          {navGroups.map((group) => (
            <div key={group.group}>
              <div
                className="px-3 py-1 text-xs font-semibold uppercase tracking-widest"
                style={{ color: 'var(--sidebar-label)' }}
              >
                {group.group}
              </div>
              <div className="space-y-0.5 mt-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = currentView === item.id;
                  return (
                    <a
                      key={item.id}
                      href={toHash(item.id)}
                      onClick={(e) => { e.preventDefault(); onNavigate(item.id); }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`nav-item w-full text-left text-[13px] ${isActive ? 'active' : ''}`}
                      style={isActive ? { paddingLeft: '10px' } : {}}
                    >
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand' : ''}`} aria-hidden="true" />
                      <span className="flex-1">{item.label}</span>
                      {badges[item.id] > 0 && (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-brand text-white text-xs font-semibold flex items-center justify-center">
                          {badges[item.id]}
                        </span>
                      )}
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User profile */}
        <div className="p-3 shrink-0" style={{ borderTop: '1px solid var(--sidebar-border)' }}>
          <div ref={userMenuRef} className="relative">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              aria-label="Account menu"
              aria-expanded={showUserMenu}
              className="w-full flex items-center gap-2.5 p-2 rounded-lg transition-colors text-left"
              style={{ background: showUserMenu ? 'var(--sidebar-active)' : 'transparent' }}
              onMouseEnter={e => { if (!showUserMenu) (e.currentTarget as HTMLElement).style.background = 'var(--sidebar-hover)'; }}
              onMouseLeave={e => { if (!showUserMenu) (e.currentTarget as HTMLElement).style.background = 'transparent'; }}
            >
              <UserAvatar user={activeUser} size="sm" />
              <div className="flex-1 min-w-0">
                <div className="text-[13px] font-semibold truncate" style={{ color: 'var(--sidebar-text-active)' }}>
                  {activeUser.name}
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--sidebar-label)' }}>
                  {activeUser.role === 'ADMIN' ? 'Administrator' : 'Sales Executive'}
                </div>
              </div>
              <ChevronDown className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--sidebar-label)' }} />
            </button>

            {/* User dropdown */}
            {showUserMenu && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden z-50">
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-100">
                  <div className="text-xs font-semibold text-slate-900 truncate">{activeUser.name}</div>
                  <div className="text-xs text-slate-500 truncate">{activeUser.email}</div>
                </div>

                {isAdmin && canImpersonate && (
                <div className="p-1.5">
                  <div className="px-2 py-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
                    View as user
                  </div>
                  {users.filter(u => u.status === 'ACTIVE').map(u => (
                    <button
                      key={u.id}
                      onClick={() => { switchUser(u.id); setShowUserMenu(false); }}
                      className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs transition-colors cursor-pointer ${
                        u.id === activeUser.id
                          ? 'bg-slate-100 text-slate-900 font-semibold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <UserAvatar user={u} size="xs" />
                      <span className="flex-1 truncate">{u.name}</span>
                      {u.id === activeUser.id && (
                        <span className="text-xs text-emerald-600 font-semibold">Active</span>
                      )}
                    </button>
                  ))}
                </div>
                )}

                <div className="p-1.5 border-t border-slate-100">
                  <button
                    onClick={() => { setShowChangePassword(true); setShowUserMenu(false); }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Change password
                  </button>
                  <button
                    onClick={() => { logout(); setShowUserMenu(false); }}
                    className="w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* ═══ MAIN CONTENT ═══ */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* ═══ HEADER ═══ */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between sticky top-0 z-20">

          {/* Left: Mobile menu + page title */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="md:hidden btn btn-ghost btn-sm p-1.5"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            {/* Page breadcrumb */}
            <div className="hidden md:flex items-center gap-1.5 text-sm">
              <span className="text-slate-500 text-xs">STON</span>
              <ChevronRight className="w-3 h-3 text-slate-300" />
              <span className="font-semibold text-slate-900 text-sm">{viewMeta.title}</span>
            </div>

            <div className="md:hidden">
              <SarvopayaLogo size="sm" variant="horizontal" />
            </div>
          </div>

          {/* Center: Global search */}
          <div className="hidden sm:block flex-1 max-w-xs mx-6">
            <button
              onClick={() => setShowGlobalSearch(true)}
              className="w-full flex items-center gap-2 px-3 h-8 rounded-lg border border-slate-200 bg-slate-50 text-slate-500 text-xs hover:border-slate-300 hover:bg-white transition-colors cursor-text"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="flex-1 text-left">Search leads, clients...</span>
              <kbd className="text-xs tabular-nums text-slate-500 bg-white border border-slate-200 rounded px-1">⌘K</kbd>
            </button>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1.5">
            {/* Mobile search */}
            <button
              onClick={() => setShowGlobalSearch(true)}
              aria-label="Search"
              className="sm:hidden btn btn-ghost btn-sm p-1.5"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Quick add */}
            <button
              onClick={onOpenAddLead}
              className="btn btn-primary btn-sm text-xs hidden sm:flex"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Lead</span>
            </button>

            {/* Notifications */}
            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setShowNotifications(!showNotifications)}
                aria-label={`Notifications${unreadCount > 0 ? `, ${unreadCount} unread` : ''}`}
                aria-expanded={showNotifications}
                className="btn btn-ghost btn-sm p-1.5 relative"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 w-2 h-2 rounded-full bg-brand border-2 border-white" />
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-1 w-80 bg-white rounded-xl border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
                    <span className="text-sm font-semibold text-slate-900">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="badge badge-red">{unreadCount} new</span>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                    {notifications.length === 0 ? (
                      <div className="empty-state py-10">
                        <div className="empty-state-icon"><Bell className="w-5 h-5 text-slate-500" /></div>
                        <p className="empty-state-title">No notifications</p>
                        <p className="empty-state-desc">You're all caught up!</p>
                      </div>
                    ) : (
                      notifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          onClick={() => { markNotificationRead(n.id); }}
                          className={`w-full flex items-start gap-3 px-4 py-3 text-left hover:bg-slate-50 transition-colors ${!n.read ? 'bg-blue-50/40' : ''}`}
                        >
                          <div className="mt-0.5 shrink-0">
                            <NotifIcon type={n.type} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">{n.title}</div>
                            <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{n.message}</div>
                          </div>
                          {!n.read && (
                            <div className="mt-1 w-2 h-2 rounded-full bg-brand shrink-0" />
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User avatar (desktop) */}
            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-slate-200 ml-1">
              <UserAvatar user={activeUser} size="sm" />
              <div className="text-left">
                <div className="text-xs font-semibold text-slate-900 leading-tight">{activeUser.name}</div>
                <div className="text-xs text-slate-500 leading-tight">
                  {activeUser.role === 'ADMIN' ? 'Admin' : 'Sales Rep'}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Mobile nav drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 z-10">
            <div className="p-3">
              <button
                onClick={onOpenAddLead}
                className="btn btn-primary btn-md w-full mb-3 text-sm"
              >
                <Plus className="w-4 h-4" />
                New Lead
              </button>
            </div>
            <nav className="px-3 pb-3 space-y-3">
              {navGroups.map(group => (
                <div key={group.group}>
                  <div className="px-2 py-1 text-xs font-semibold uppercase tracking-widest text-slate-500">
                    {group.group}
                  </div>
                  {group.items.map(item => {
                    const Icon = item.icon;
                    const isActive = currentView === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => { onNavigate(item.id); setMobileMenuOpen(false); }}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                          isActive
                            ? 'bg-[#EAF3FF] text-brand'
                            : 'text-slate-700 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${isActive ? 'text-brand' : 'text-slate-500'}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              ))}

              <div className="pt-2 border-t border-slate-100">
                <button
                  onClick={logout}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </nav>
          </div>
        )}

        {/* Page content */}
        <main id="main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto outline-none">
          {children}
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
        onSelectLead={(leadId) => {
          if (onSelectLead) {
            onSelectLead(leadId);
          } else {
            onNavigate('leads');
          }
          setShowGlobalSearch(false);
        }}
        onOpenAddLead={() => { onOpenAddLead(); setShowGlobalSearch(false); }}
      />
    </div>
  );
};
