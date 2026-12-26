import React, { useState } from 'react';
import {
  UserPlus,
  Phone,
  CheckCircle2,
  Trash2,
  KeyRound,
  X,
  Edit3,
  UserCheck,
  Copy,
  Check,
  UserX,
  Search,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useCRMData } from '../../contexts/CRMDataContext';
import { User, UserRole, UserStatus } from '../../types';
import { formatCurrency, formatDate } from '../../utils/timezone';
import { UserAvatar } from '../common/UserAvatar';

export const TeamManagementView: React.FC = () => {
  const {
    users,
    pendingUsers,
    currentUser,
    isAdmin,
    createUser,
    resetPassword,
    deleteUser,
    updateUserCredentials,
    approveUser,
    rejectUser,
  } = useAuth();
  const { leads } = useCRMData();

  const [activeTab, setActiveTab] = useState<'roster' | 'pending'>('roster');
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [search, setSearch] = useState('');

  // Add User State
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('SALES_EXECUTIVE');
  const [title, setTitle] = useState('Sales Executive');

  // Edit User State
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('SALES_EXECUTIVE');
  const [editTitle, setEditTitle] = useState('');
  const [editStatus, setEditStatus] = useState<UserStatus>('ACTIVE');

  // Notifications. Passwords are never stored in readable form, so a temporary password is
  // shown exactly once, here, right after it is issued.
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [issued, setIssued] = useState<{ name: string; email: string; password: string } | null>(null);
  const [issuedCopied, setIssuedCopied] = useState(false);

  const handleCopyEmail = (u: User) => {
    navigator.clipboard.writeText(u.email);
    setCopiedId(u.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleCopyIssued = () => {
    if (!issued) return;
    navigator.clipboard.writeText(
      `STON sign-in\nEmail: ${issued.email}\nTemporary password: ${issued.password}\n(You will be asked to choose a new password at first sign-in.)`
    );
    setIssuedCopied(true);
    setTimeout(() => setIssuedCopied(false), 2000);
  };

  const handleResetPassword = async (u: User) => {
    if (!window.confirm(`Issue a new temporary password for ${u.name}? Their current password will stop working.`)) return;
    const temp = await resetPassword(u.id);
    if (temp) setIssued({ name: u.name, email: u.email, password: temp });
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim()) {
      alert('Official corporate email and employee name are mandatory.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      alert('Please enter a valid corporate email format (e.g. name@company.com).');
      return;
    }

    let result;
    try {
      result = await createUser({
        name,
        email: email.trim().toLowerCase(),
        username: username || email.trim().toLowerCase().split('@')[0],
        password: password || undefined, // blank = auto-generate a temporary password
        phone,
        role,
        title: title || (role === 'ADMIN' ? 'Sales Manager' : 'Sales Executive'),
      });
    } catch (err) {
      setErrorNotice(err instanceof Error ? err.message : 'Could not create the user.');
      setTimeout(() => setErrorNotice(null), 6000);
      return;
    }

    setIssued({
      name: result.user.name,
      email: result.user.email,
      password: result.tempPassword || password,
    });
    setSuccessNotice(`Account created for ${result.user.name}. Share the temporary password below — it is shown only once.`);
    setShowAddUserModal(false);
    setName('');
    setEmail('');
    setUsername('');
    setPassword('');
    setPhone('');
    setTitle('Sales Executive');
    setRole('SALES_EXECUTIVE');

  };

  const openEditModal = (u: User) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditEmail(u.email);
    setEditUsername(u.username);
    setEditPassword('');
    setEditPhone(u.phone);
    setEditRole(u.role);
    setEditTitle(u.title);
    setEditStatus(u.status);
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;

    if (!editEmail.trim()) {
      alert('Corporate email address cannot be empty.');
      return;
    }

    const res = await updateUserCredentials(editingUser.id, {
      name: editName,
      email: editEmail.trim().toLowerCase(),
      username: editUsername,
      password: editPassword || undefined, // blank = keep current password
      phone: editPhone,
      role: editRole,
      title: editTitle,
      status: editStatus,
    });

    if (!res.success) {
      setErrorNotice(res.error || 'Could not update the user.');
      setTimeout(() => setErrorNotice(null), 6000);
      return;
    }
    setSuccessNotice(`Credentials & authorization updated for ${editName}.`);
    setEditingUser(null);

    setTimeout(() => {
      setSuccessNotice(null);
    }, 4000);
  };

  const handleApprove = (u: User) => {
    approveUser(u.id);
    setSuccessNotice(`Authorized ${u.name} (${u.email})! They can now log in with their corporate email credentials.`);
    setTimeout(() => setSuccessNotice(null), 5000);
  };

  const handleReject = (u: User) => {
    if (confirm(`Reject and delete access request from ${u.name} (${u.email})?`)) {
      rejectUser(u.id);
      setSuccessNotice(`Access request for ${u.email} was rejected and purged.`);
      setTimeout(() => setSuccessNotice(null), 4000);
    }
  };

  const activeUsers = users.filter((u) => u.status !== 'PENDING_APPROVAL');
  const q = search.trim().toLowerCase();
  const shownUsers = q
    ? activeUsers.filter((u) => [u.name, u.email, u.title, u.phone].some((v) => (v || '').toLowerCase().includes(q)))
    : activeUsers;
  const adminCount = activeUsers.filter((u) => u.role === 'ADMIN').length;
  const suspendedCount = activeUsers.filter((u) => u.status === 'INACTIVE').length;

  const stats = (u: User) => {
    const repLeads = leads.filter((l) => l.ownerId === u.id);
    return {
      count: repLeads.length,
      pipeline: repLeads.filter((l) => l.stage !== 'WON' && l.stage !== 'LOST').reduce((a, l) => a + (l.dealValue || 0), 0),
      won: repLeads.filter((l) => l.stage === 'WON').reduce((a, l) => a + (l.dealValue || 0), 0),
    };
  };

  const iconBtn = 'p-1.5 rounded-lg text-slate-500 hover:text-ink hover:bg-slate-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand';

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="page-description">Who can sign in, what they can do, and how their pipeline looks.</p>
        </div>
        {isAdmin && (
          <button type="button" onClick={() => setShowAddUserModal(true)} className="btn btn-primary btn-md self-start sm:self-auto">
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            Add user
          </button>
        )}
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Members', value: activeUsers.length, sub: `${activeUsers.length - adminCount} sales · ${adminCount} admin` },
          { label: 'Pending approval', value: pendingUsers.length, sub: pendingUsers.length ? 'Waiting for you' : 'All caught up', hot: pendingUsers.length > 0 },
          { label: 'Suspended', value: suspendedCount, sub: suspendedCount ? 'Cannot sign in' : 'None' },
          { label: 'Must change password', value: activeUsers.filter((u) => u.mustChangePassword).length, sub: 'At next sign-in' },
        ].map((c) => (
          <div key={c.label} className={`card px-4 py-3 ${c.hot ? '!border-amber-300' : ''}`}>
            <div className="text-sm font-medium text-slate-600">{c.label}</div>
            <div className={`text-2xl font-bold tabular-nums ${c.hot ? 'text-amber-700' : 'text-ink'}`}>{c.value}</div>
            <div className="text-xs text-slate-600">{c.sub}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Team sections" className="flex gap-1 border-b border-line">
        {([
          { id: 'roster', label: `Members (${activeUsers.length})` },
          { id: 'pending', label: 'Pending approval', badge: pendingUsers.length },
        ] as const).map((t) => (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={activeTab === t.id}
            onClick={() => setActiveTab(t.id)}
            className={`-mb-px py-2.5 px-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand rounded-t ${
              activeTab === t.id ? 'border-brand text-brand' : 'border-transparent text-slate-600 hover:text-ink'
            }`}
          >
            {t.label}
            {'badge' in t && t.badge > 0 && (
              <span className="min-w-5 h-5 px-1 rounded-full bg-amber-500 text-white text-xs font-bold flex items-center justify-center">{t.badge}</span>
            )}
          </button>
        ))}
      </div>

      {errorNotice && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-800 font-semibold">
          {errorNotice}
        </div>
      )}

      {issued && (
        <div role="alert" className="p-4 bg-amber-50 border border-amber-300 rounded-xl space-y-2">
          <div className="text-sm font-bold text-amber-900">Temporary password for {issued.name} — shown only once</div>
          <div className="flex flex-wrap items-center gap-3">
            <code className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 font-mono text-sm font-bold text-ink select-all">{issued.password}</code>
            <button type="button" onClick={handleCopyIssued} className="btn btn-secondary btn-sm">
              {issuedCopied ? 'Copied' : 'Copy sign-in details'}
            </button>
            <button type="button" onClick={() => setIssued(null)} className="btn btn-primary btn-sm">I have shared it — dismiss</button>
          </div>
          <p className="text-xs text-amber-900">Passwords are stored as one-way hashes and cannot be viewed again. {issued.name.split(' ')[0]} must choose a new password at first sign-in.</p>
        </div>
      )}

      {successNotice && (
        <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
          <span className="font-medium">{successNotice}</span>
        </div>
      )}

      {/* PENDING */}
      {activeTab === 'pending' && (
        pendingUsers.length === 0 ? (
          <div className="card p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold text-ink">No pending access requests</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto">New sign-ups appear here. Nobody can use the CRM until you approve them.</p>
          </div>
        ) : (
          <ul className="card divide-y divide-line">
            {pendingUsers.map((p) => (
              <li key={p.id} className="flex flex-col md:flex-row md:items-center gap-3 p-4">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="w-10 h-10 rounded-full bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 font-semibold">
                    {(p.name || '?').trim()[0]?.toUpperCase()}
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-ink truncate">{p.name}</div>
                    <div className="text-xs text-slate-600 truncate">{p.email}{p.phone ? ` · ${p.phone}` : ''}</div>
                    <div className="text-xs text-slate-600">
                      {p.title} · requested {p.requestedAt ? formatDate(p.requestedAt) : 'recently'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button type="button" onClick={() => handleApprove(p)} className="btn btn-primary btn-sm">
                    <UserCheck className="w-4 h-4" aria-hidden="true" /> Approve
                  </button>
                  <button type="button" onClick={() => handleReject(p)} className="btn btn-secondary btn-sm">
                    <UserX className="w-4 h-4" aria-hidden="true" /> Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      )}

      {/* ROSTER */}
      {activeTab === 'roster' && (
        <div className="space-y-3">
          <div className="relative sm:max-w-xs">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
            <label htmlFor="team-search" className="sr-only">Search team members</label>
            <input
              id="team-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email or title"
              className="input pl-9"
            />
          </div>

          <div className="card overflow-hidden">
            <div className="overflow-x-auto relative">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-semibold text-slate-600 bg-slate-50 border-b border-line">
                    <th scope="col" className="px-4 py-2.5">Member</th>
                    <th scope="col" className="px-3 py-2.5 hidden md:table-cell">Role</th>
                    <th scope="col" className="px-3 py-2.5 hidden lg:table-cell">Status</th>
                    <th scope="col" className="px-3 py-2.5 text-right hidden sm:table-cell">Pipeline</th>
                    <th scope="col" className="px-3 py-2.5 text-right hidden lg:table-cell">Won</th>
                    <th scope="col" className="px-3 py-2.5 hidden xl:table-cell">Last sign-in</th>
                    {isAdmin && <th scope="col" className="px-3 py-2.5 text-right"><span className="sr-only">Actions</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {shownUsers.map((u) => {
                    const st = stats(u);
                    const isMe = u.id === currentUser?.id;
                    return (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <td className="px-3 sm:px-4 py-3 max-w-[14rem] sm:max-w-none">
                          <div className="flex items-center gap-3 min-w-0">
                            <UserAvatar user={u} size="md" />
                            <div className="min-w-0">
                              <div className="font-semibold text-ink flex items-center gap-1.5 flex-wrap">
                                <span className="truncate">{u.name}</span>
                                {isMe && <span className="text-xs font-semibold text-emerald-700">(you)</span>}
                                {u.status === 'INACTIVE' && <span className="lg:hidden badge badge-red">Suspended</span>}
                              </div>
                              <div className="text-xs text-slate-600 truncate">{u.title}</div>
                              <div className="text-xs text-slate-600 truncate select-all">{u.email}</div>
                              <div className="md:hidden text-xs text-slate-600 mt-0.5">
                                {u.role === 'ADMIN' ? 'Administrator' : 'Sales executive'}
                                <span className="sm:hidden"> · {formatCurrency(st.pipeline)} pipeline</span>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 hidden md:table-cell">
                          <span className={`badge ${u.role === 'ADMIN' ? 'badge-blue' : 'badge-slate'}`}>
                            {u.role === 'ADMIN' ? 'Administrator' : 'Sales executive'}
                          </span>
                        </td>
                        <td className="px-3 py-3 hidden lg:table-cell">
                          {u.status === 'INACTIVE' ? (
                            <span className="badge badge-red">Suspended</span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" aria-hidden="true" /> Active
                            </span>
                          )}
                          {u.mustChangePassword && <div className="text-xs text-amber-700 mt-0.5">Password change pending</div>}
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums hidden sm:table-cell">
                          <div className="font-semibold text-ink">{formatCurrency(st.pipeline)}</div>
                          <div className="text-xs text-slate-600">{st.count} lead{st.count === 1 ? '' : 's'}</div>
                        </td>
                        <td className="px-3 py-3 text-right tabular-nums font-semibold text-emerald-700 hidden lg:table-cell">{formatCurrency(st.won)}</td>
                        <td className="px-3 py-3 text-xs text-slate-600 hidden xl:table-cell whitespace-nowrap">
                          {u.lastLogin ? formatDate(u.lastLogin) : 'Never'}
                        </td>
                        {isAdmin && (
                          <td className="px-3 py-3">
                            <div className="flex items-center justify-end gap-0.5">
                              <button type="button" onClick={() => handleCopyEmail(u)} className={`${iconBtn} hidden sm:inline-flex`} title="Copy login email" aria-label={`Copy email of ${u.name}`}>
                                {copiedId === u.id ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                              </button>
                              {!isMe && (
                                <button type="button" onClick={() => handleResetPassword(u)} className={iconBtn} title="Reset password" aria-label={`Reset password for ${u.name}`}>
                                  <KeyRound className="w-4 h-4" />
                                </button>
                              )}
                              <button type="button" onClick={() => openEditModal(u)} className={iconBtn} title="Edit account" aria-label={`Edit ${u.name}`}>
                                <Edit3 className="w-4 h-4" />
                              </button>
                              {u.id !== 'user-admin' && !isMe && (
                                <button
                                  type="button"
                                  onClick={() => { if (confirm(`Revoke authorization and delete account for ${u.name}?`)) deleteUser(u.id); }}
                                  className={`${iconBtn} hover:!text-red-600 hover:!bg-red-50`}
                                  title="Delete user"
                                  aria-label={`Delete ${u.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                  {shownUsers.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-600">
                        {q ? <>No members match “{search}”.</> : 'No team members yet.'}
                        {q && <button type="button" onClick={() => setSearch('')} className="ml-2 font-semibold text-brand hover:underline cursor-pointer">Clear search</button>}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="modal-backdrop">
          <div className="modal max-w-md">
            <div className="modal-header">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Edit Account</h3>
                <p className="text-xs text-slate-500">Update credentials for {editingUser.name}</p>
              </div>
              <button onClick={() => setEditingUser(null)} className="btn btn-ghost btn-sm p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleUpdateUser}>
              <div className="modal-body space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-sm">Full Name</label>
                    <input type="text" required value={editName} onChange={(e) => setEditName(e.target.value)} className="input" />
                  </div>
                  <div>
                    <label className="label-sm">Job Title</label>
                    <input type="text" required value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="input" />
                  </div>
                </div>
                <div>
                  <label className="label-sm">Login Email <span className="text-red-500">*</span></label>
                  <input type="email" required value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="input tabular-nums" />
                </div>
                <div>
                  <label className="label-sm">New password <span className="font-normal text-slate-500">(leave blank to keep current)</span></label>
                  <input type="password" autoComplete="new-password" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} placeholder="8+ chars, letters & numbers" className="input tabular-nums" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-sm">Role</label>
                    <select value={editRole} disabled={editingUser.id === 'user-admin'} onChange={(e) => setEditRole(e.target.value as UserRole)} className="select">
                      <option value="SALES_EXECUTIVE">Sales Executive</option>
                      <option value="ADMIN">Administrator</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-sm">Status</label>
                    <select value={editStatus} disabled={editingUser.id === 'user-admin'} onChange={(e) => setEditStatus(e.target.value as UserStatus)} className="select">
                      <option value="ACTIVE">Active</option>
                      <option value="PENDING_APPROVAL">Pending</option>
                      <option value="INACTIVE">Suspended</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setEditingUser(null)} className="btn btn-secondary btn-md">Cancel</button>
                <button type="submit" className="btn btn-primary btn-md">Save Changes</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add User Modal */}
      {showAddUserModal && (
        <div className="modal-backdrop">
          <div className="modal max-w-md">
            <div className="modal-header">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Add Team Member</h3>
                <p className="text-xs text-slate-500">Provision a new user account</p>
              </div>
              <button onClick={() => setShowAddUserModal(false)} className="btn btn-ghost btn-sm p-1">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser}>
              <div className="modal-body space-y-3">
                <div>
                  <label className="label-sm">Full Name *</label>
                  <input type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder="Karan Kapoor" className="input" />
                </div>
                <div>
                  <label className="label-sm">Corporate Email * <span className="text-slate-500">(login identifier)</span></label>
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="karan@sarvopaya.com" className="input tabular-nums" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-sm">Phone</label>
                    <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98000 00000" className="input" />
                  </div>
                  <div>
                    <label className="label-sm">Initial password <span className="font-normal text-slate-500">(blank = auto-generate)</span></label>
                    <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Auto-generated if empty" className="input tabular-nums" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="label-sm">Role</label>
                    <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className="select">
                      <option value="SALES_EXECUTIVE">Sales Executive</option>
                      <option value="ADMIN">Administrator</option>
                    </select>
                  </div>
                  <div>
                    <label className="label-sm">Job Title</label>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Sales Associate" className="input" />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" onClick={() => setShowAddUserModal(false)} className="btn btn-secondary btn-md">Cancel</button>
                <button type="submit" className="btn btn-primary btn-md">
                  <UserPlus className="w-4 h-4" />
                  Authorize User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
