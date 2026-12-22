import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  Mail,
  Phone,
  ShieldCheck,
  CheckCircle2,
  Trash2,
  KeyRound,
  X,
  Lock,
  Edit3,
  Eye,
  EyeOff,
  UserCheck,
  Shield,
  Key,
  Copy,
  Check,
  AlertTriangle,
  UserX,
  ShieldAlert,
  Clock,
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

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="page-title">Team Management</h2>
          <p className="page-description">Corporate access control with mandatory email verification.</p>
        </div>
        {isAdmin && (
          <button onClick={() => setShowAddUserModal(true)} className="btn btn-primary btn-md self-start sm:self-auto">
            <UserPlus className="w-4 h-4 text-brand" />
            Add User
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 bg-white rounded-t-xl">
        <button
          onClick={() => setActiveTab('roster')}
          className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === 'roster' ? 'border-brand text-brand' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Team ({activeUsers.length})
        </button>
        <button
          onClick={() => setActiveTab('pending')}
          className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'pending' ? 'border-brand text-brand' : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Pending Approval
          {pendingUsers.length > 0 && (
            <span className="w-4 h-4 rounded-full bg-red-500 text-white text-xs font-bold flex items-center justify-center">
              {pendingUsers.length}
            </span>
          )}
        </button>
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
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 flex items-center gap-2 animate-in fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="font-semibold">{successNotice}</span>
        </div>
      )}

      {/* PENDING APPROVAL QUEUE TAB */}
      {activeTab === 'pending' && (
        <div className="space-y-4">
          {pendingUsers.length === 0 ? (
            <div className="bg-white p-12 rounded-2xl border border-slate-200 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">No Pending Access Requests</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                All user accounts are vetted and authorized. Unregistered and random users cannot log in.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pendingUsers.map((p) => (
                <div
                  key={p.id}
                  className="bg-white rounded-2xl border-2 border-amber-300 p-5 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full inline-block mb-1">
                        Requires Your Approval
                      </span>
                      <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                      <p className="text-xs text-slate-500">{p.title} · {p.role === 'ADMIN' ? 'Admin' : 'Sales Rep'}</p>
                    </div>
                    <Clock className="w-5 h-5 text-amber-500" />
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl space-y-1.5 text-xs text-slate-700 border border-slate-200">
                    <div className="flex items-center gap-2">
                      <Mail className="w-3.5 h-3.5 text-brand" />
                      <span>Corporate Email: <strong>{p.email}</strong></span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5 text-slate-500" />
                      <span>Phone: {p.phone}</span>
                    </div>
                    <div className="text-xs text-slate-500 pt-1 border-t border-slate-200">
                      Requested on: {p.requestedAt ? formatDate(p.requestedAt) : 'Recently'}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      onClick={() => handleApprove(p)}
                      className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>Approve Access</span>
                    </button>
                    <button
                      onClick={() => handleReject(p)}
                      className="py-2 px-3 bg-slate-100 hover:bg-red-50 text-slate-700 hover:text-red-700 text-xs font-semibold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5 border border-slate-200"
                    >
                      <UserX className="w-4 h-4" />
                      <span>Decline</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* AUTHORIZED TEAM ROSTER TAB */}
      {activeTab === 'roster' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activeUsers.map((u) => {
            const repLeads = leads.filter((l) => l.ownerId === u.id);
            const repWon = repLeads.filter((l) => l.stage === 'WON');
            const repPipeline = repLeads
              .filter((l) => l.stage !== 'WON' && l.stage !== 'LOST')
              .reduce((acc, l) => acc + (l.dealValue || 0), 0);
            const repWonRev = repWon.reduce((acc, l) => acc + (l.dealValue || 0), 0);

            return (
              <div
                key={u.id}
                className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between space-y-4"
              >
                <div>
                  {/* User Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <UserAvatar user={u} size="lg" />
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{u.name}</span>
                          {u.id === currentUser?.id && (
                            <span className="text-xs text-emerald-600 font-semibold">(You)</span>
                          )}
                          {u.status === 'INACTIVE' && (
                            <span className="text-xs text-red-600 bg-red-50 px-1.5 py-0.5 rounded font-bold">
                              Suspended
                            </span>
                          )}
                        </h3>
                        <p className="text-xs text-slate-500">{u.title}</p>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${
                              u.role === 'ADMIN'
                                ? 'bg-red-50 text-red-700 border border-red-200'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {u.role === 'ADMIN' ? '👑 Administrator' : 'Sales Executive'}
                          </span>
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            ✓ Authorized
                          </span>
                        </div>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(u)}
                          className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                          title="Update credentials / email"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {u.id !== 'user-admin' && (
                          <button
                            onClick={() => {
                              if (confirm(`Revoke authorization and delete account for ${u.name}?`)) {
                                deleteUser(u.id);
                              }
                            }}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            title="Delete User"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Mandatory Email Credential Display */}
                  <div className="mt-3.5 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2">
                    <div className="flex items-center justify-between text-xs pb-1.5 border-b border-slate-200/70">
                      <span className="font-bold text-slate-700 flex items-center gap-1.5">
                        <Key className="w-3.5 h-3.5 text-brand" />
                        Sign-in account
                      </span>
                      <button
                        onClick={() => handleCopyEmail(u)}
                        className="text-xs font-bold text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                        title="Copy login email"
                      >
                        {copiedId === u.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-600" />
                            <span className="text-emerald-700">Copied!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy email</span>
                          </>
                        )}
                      </button>
                    </div>

                    <div className="space-y-1.5 text-xs">
                      <div>
                        <span className="text-xs text-slate-500 font-bold uppercase block">
                          Required Login Email
                        </span>
                        <div className="flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5 text-slate-500" />
                          <span className="font-bold text-slate-900 select-all">{u.email}</span>
                        </div>
                      </div>

                      <div className="pt-1">
                        <span className="text-xs text-slate-500 font-bold uppercase block">Password</span>
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="flex items-center gap-1.5 text-slate-700">
                            <Lock className="w-3.5 h-3.5 text-slate-500" />
                            <span className="font-semibold">Set (hidden)</span>
                            {u.mustChangePassword && <span className="text-xs text-amber-700 font-semibold">· change pending</span>}
                          </span>
                          {u.id !== currentUser?.id && (
                            <button
                              type="button"
                              onClick={() => handleResetPassword(u)}
                              className="text-xs font-bold text-brand hover:underline cursor-pointer"
                            >
                              Reset password
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="pt-1 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-1 border-t border-slate-200/50">
                      <span>Phone: {u.phone}</span>
                      <span>Last login: {u.lastLogin ? formatDate(u.lastLogin) : 'Pending first sign-in'}</span>
                    </div>
                  </div>
                </div>

                {/* Rep Pipeline Scope Stats */}
                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-xl">
                    <span className="text-xs uppercase font-bold text-slate-500 block">
                      {u.role === 'ADMIN' ? 'Company Pipeline' : 'Assigned Pipeline'}
                    </span>
                    <span className="tabular-nums font-bold text-slate-900">{formatCurrency(repPipeline)}</span>
                  </div>
                  <div className="p-2.5 bg-emerald-50 rounded-xl">
                    <span className="text-xs uppercase font-bold text-emerald-800 block">
                      {u.role === 'ADMIN' ? 'Total Won' : 'Rep Won Deals'}
                    </span>
                    <span className="tabular-nums font-bold text-emerald-800">{formatCurrency(repWonRev)}</span>
                  </div>
                </div>
              </div>
            );
          })}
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
