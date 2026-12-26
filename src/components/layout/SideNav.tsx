import React, { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ChevronDown, KeyRound, LogOut, PanelLeftClose, PanelLeftOpen, Plus, X } from 'lucide-react';
import { Logo } from '../common/Logo';
import { UserAvatar } from '../common/UserAvatar';
import { toHash } from '../../router';
import { User } from '../../types';

export interface NavItem { id: string; label: string; icon: LucideIcon }
export interface NavGroup { group: string; items: NavItem[] }

interface SideNavProps {
  variant: 'rail' | 'drawer';
  groups: NavGroup[];
  currentView: string;
  onNavigate: (view: string) => void;
  badges: Record<string, number>;
  onOpenAddLead: () => void;
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
  onClose?: () => void;
  user: User;
  isAdmin: boolean;
  users: User[];
  canImpersonate?: boolean;
  switchUser: (id: string) => void;
  logout: () => void;
  onChangePassword: () => void;
}

interface AccountPanelProps {
  user: User; isAdmin: boolean; users: User[]; canImpersonate?: boolean;
  switchUser: (id: string) => void; logout: () => void; onChangePassword: () => void;
  onDone: () => void; className?: string;
}

/** The dropdown behind the avatar: identity, "view as user" (admins), change password, sign out. */
export const AccountPanel: React.FC<AccountPanelProps> = ({ user, isAdmin, users, canImpersonate, switchUser, logout, onChangePassword, onDone, className = '' }) => (
  <div className={`absolute bg-white rounded-xl border border-line shadow-[0_12px_40px_rgba(11,23,48,0.16)] overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150 ${className}`}>
    <div className="px-3 py-2.5 bg-slate-50 border-b border-line">
      <div className="text-sm font-semibold text-ink truncate">{user.name}</div>
      <div className="text-xs text-slate-600 truncate">{user.email}</div>
    </div>
    {isAdmin && canImpersonate && (
      <div className="p-1.5 max-h-48 overflow-y-auto">
        <div className="px-2 py-1 text-xs font-semibold text-slate-500">View as user</div>
        {users.filter((u) => u.status === 'ACTIVE').map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => { switchUser(u.id); onDone(); }}
            className={`w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm cursor-pointer ${u.id === user.id ? 'bg-slate-100 text-ink font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}
          >
            <UserAvatar user={u} size="xs" />
            <span className="flex-1 truncate text-left">{u.name}</span>
            {u.id === user.id && <span className="text-xs text-emerald-600 font-semibold">Active</span>}
          </button>
        ))}
      </div>
    )}
    <div className="p-1.5 border-t border-line">
      <button type="button" onClick={() => { onChangePassword(); onDone(); }} className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
        <KeyRound className="w-4 h-4" aria-hidden="true" /> Change password
      </button>
      <button type="button" onClick={() => { logout(); onDone(); }} className="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 cursor-pointer">
        <LogOut className="w-4 h-4" aria-hidden="true" /> Sign Out
      </button>
    </div>
  </div>
);

export const SideNav: React.FC<SideNavProps> = ({
  variant, groups, currentView, onNavigate, badges, onOpenAddLead, collapsed = false, onToggleCollapsed, onClose,
  user, isAdmin, users, canImpersonate, switchUser, logout, onChangePassword,
}) => {
  const slim = variant === 'rail' && collapsed;
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const down = (e: MouseEvent) => { if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    document.addEventListener('mousedown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', down); document.removeEventListener('keydown', key); };
  }, [menuOpen]);

  const go = (id: string) => { onNavigate(id); onClose?.(); };
  const itemBase = 'relative flex items-center gap-3 rounded-lg text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Brand row */}
      <div className={`h-14 flex items-center shrink-0 border-b border-line ${slim ? 'justify-center px-2' : 'justify-between pl-4 pr-2'}`}>
        {slim ? (
          <Logo variant="mark" size="sm" />
        ) : (
          <Logo size="sm" className="max-w-[140px]" />
        )}
        {variant === 'rail' && onToggleCollapsed && !slim && (
          <button type="button" onClick={onToggleCollapsed} aria-label="Collapse sidebar" title="Collapse sidebar" className="p-2 rounded-lg text-slate-500 hover:text-ink hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <PanelLeftClose className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        )}
        {variant === 'drawer' && (
          <button type="button" onClick={onClose} aria-label="Close menu" data-autofocus className="p-2 rounded-lg text-slate-500 hover:text-ink hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Primary action */}
      <div className={`shrink-0 ${slim ? 'p-2' : 'p-3'}`}>
        <button
          type="button"
          onClick={() => { onOpenAddLead(); onClose?.(); }}
          title={slim ? 'New lead' : undefined}
          aria-label={slim ? 'New lead' : undefined}
          className={`btn btn-primary btn-md w-full ${slim ? 'px-0' : ''}`}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {!slim && 'New lead'}
        </button>
      </div>

      {/* Navigation */}
      <nav aria-label="Main" className={`flex-1 overflow-y-auto pb-3 ${slim ? 'px-2' : 'px-3'}`}>
        {groups.map((g, gi) => (
          <div key={g.group} className={gi === 0 ? '' : slim ? 'mt-3 pt-3 border-t border-line' : 'mt-5'}>
            {!slim && <div className="px-3 mb-1.5 text-xs font-semibold text-slate-500">{g.group}</div>}
            <ul className="space-y-0.5">
              {g.items.map((item) => {
                const Icon = item.icon;
                const active = currentView === item.id;
                const count = badges[item.id] || 0;
                return (
                  <li key={item.id}>
                    <a
                      href={toHash(item.id)}
                      onClick={(e) => { e.preventDefault(); go(item.id); }}
                      aria-current={active ? 'page' : undefined}
                      aria-label={slim ? `${item.label}${count ? `, ${count} need attention` : ''}` : undefined}
                      title={slim ? item.label : undefined}
                      className={`${itemBase} ${slim ? 'justify-center h-10' : 'px-3 py-2'} ${
                        active ? 'bg-brand-light text-brand font-semibold' : 'text-slate-600 font-medium hover:bg-slate-100 hover:text-ink'
                      }`}
                    >
                      {active && !slim && <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r bg-brand" aria-hidden="true" />}
                      <span className="relative shrink-0">
                        <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
                        {slim && count > 0 && <span className="absolute -top-1 -right-1.5 min-w-4 h-4 px-1 rounded-full bg-brand text-white text-[10px] font-bold leading-4 text-center ring-2 ring-white" aria-hidden="true">{count > 9 ? '9+' : count}</span>}
                      </span>
                      {!slim && <span className="flex-1 truncate">{item.label}</span>}
                      {!slim && count > 0 && (
                        <span className={`min-w-5 h-5 px-1.5 rounded-full text-xs font-semibold flex items-center justify-center tabular-nums ${active ? 'bg-brand text-white' : 'bg-slate-200 text-slate-700'}`}>
                          <span aria-hidden="true">{count}</span><span className="sr-only">{count} need attention</span>
                        </span>
                      )}
                    </a>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Expand control when collapsed */}
      {variant === 'rail' && slim && onToggleCollapsed && (
        <div className="px-2 pb-2 shrink-0">
          <button type="button" onClick={onToggleCollapsed} aria-label="Expand sidebar" title="Expand sidebar" className="w-full h-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-ink hover:bg-slate-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">
            <PanelLeftOpen className="w-[18px] h-[18px]" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Account */}
      <div className={`shrink-0 border-t border-line ${slim ? 'p-2' : 'p-3'}`}>
        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Account menu"
            aria-haspopup="true"
            aria-expanded={menuOpen}
            title={slim ? user.name : undefined}
            className={`w-full flex items-center gap-2.5 rounded-lg text-left transition-colors cursor-pointer hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${menuOpen ? 'bg-slate-100' : ''} ${slim ? 'justify-center p-1.5' : 'p-2'}`}
          >
            <UserAvatar user={user} size="sm" />
            {!slim && (
              <>
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-semibold text-ink truncate">{user.name}</span>
                  <span className="block text-xs text-slate-600 truncate">{user.role === 'ADMIN' ? 'Administrator' : 'Sales executive'}</span>
                </span>
                <ChevronDown className={`w-4 h-4 text-slate-500 shrink-0 transition-transform ${menuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
              </>
            )}
          </button>

          {menuOpen && (
            <AccountPanel
              user={user} isAdmin={isAdmin} users={users} canImpersonate={canImpersonate}
              switchUser={switchUser} logout={logout} onChangePassword={onChangePassword}
              onDone={() => { setMenuOpen(false); onClose?.(); }}
              className={`bottom-full mb-2 ${slim ? 'left-0 w-64' : 'left-0 right-0'}`}
            />
          )}
        </div>
      </div>
    </div>
  );
};
