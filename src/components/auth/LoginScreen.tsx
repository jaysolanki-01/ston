import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  AlertCircle,
  UserCheck,
  UserPlus,
  Clock,
  CheckCircle2,
  ShieldAlert,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { SarvopayaLogo } from '../common/SarvopayaLogo';
import { UserAvatar } from '../common/UserAvatar';
import { UserRole } from '../../types';

export const LoginScreen: React.FC = () => {
  const { login, registerAccessRequest, users } = useAuth();

  const [mode, setMode] = useState<'LOGIN' | 'REQUEST_ACCESS'>('LOGIN');

  // Login Form State
  const [email, setEmail] = useState('jay.sarvopaya@gmail.com');
  const [password, setPassword] = useState('AdminPassword@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Request Access Form State
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqRole, setReqRole] = useState<UserRole>('SALES_EXECUTIVE');
  const [reqTitle, setReqTitle] = useState('Sales Executive');
  const [reqPassword, setReqPassword] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);

    setTimeout(() => {
      const res = login(email, password);
      if (!res.success) {
        setError(res.error || 'Authentication rejected. Email is required and access must be approved.');
      }
      setLoading(false);
    }, 250);
  };

  const handleRequestAccess = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!reqEmail.trim() || !reqName.trim()) {
      setError('Official corporate email and full name are required to submit an access request.');
      return;
    }

    const res = registerAccessRequest({
      name: reqName,
      email: reqEmail,
      phone: reqPhone,
      role: reqRole,
      title: reqTitle,
      password: reqPassword || 'Sarvopaya@2026',
    });

    if (!res.success) {
      setError(res.error || 'Failed to submit request.');
    } else {
      setSuccessMsg(res.message || 'Access request received! Awaiting Administrator (Jay) approval.');
      setReqName('');
      setReqEmail('');
      setReqPhone('');
      setReqPassword('');
      setMode('LOGIN');
    }
  };

  const handleQuickFill = (userId: string) => {
    const u = users.find((x) => x.id === userId);
    if (u) {
      setEmail(u.email);
      setPassword(u.password || 'Sarvopaya@2026');
      setError(null);
      setSuccessMsg(null);
    }
  };

  return (
    <div className="min-h-screen bg-page flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md space-y-5">
        {/* Brand */}
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <SarvopayaLogo variant="horizontal" className="max-w-[200px]" />
          </div>
          <p className="text-xs text-slate-500">Enterprise Sales Operating System</p>
        </div>

        {/* Mode Toggle */}
        <div className="flex bg-white border border-line p-1 rounded-xl text-xs font-semibold shadow-sm">
          <button type="button"
            onClick={() => { setMode('LOGIN'); setError(null); }}
            className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
              mode === 'LOGIN' ? 'bg-brand text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}>
            Sign In
          </button>
          <button type="button"
            onClick={() => { setMode('REQUEST_ACCESS'); setError(null); }}
            className={`flex-1 py-2 rounded-lg transition-all cursor-pointer ${
              mode === 'REQUEST_ACCESS' ? 'bg-brand text-white shadow-sm' : 'text-slate-500 hover:text-slate-800'
            }`}>
            Request Access
          </button>
        </div>

        {/* Form Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'LOGIN' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="label">Email <span className="text-red-500">*</span></label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="input pl-9" />
                </div>
              </div>
              <div>
                <label className="label">Password <span className="text-red-500">*</span></label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input type={showPassword ? 'text' : 'password'} required value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input pl-9 pr-10 font-mono" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-700">
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                {loading ? 'Verifying...' : 'Sign In'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleRequestAccess} className="space-y-3">
              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 flex gap-2">
                <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <span>Admin approval required. Your request will be reviewed before you can log in.</span>
              </div>
              <div>
                <label className="label-sm">Full Name *</label>
                <input type="text" required value={reqName} onChange={(e) => setReqName(e.target.value)} placeholder="Vikram Batra" className="input" />
              </div>
              <div>
                <label className="label-sm">Corporate Email *</label>
                <input type="email" required value={reqEmail} onChange={(e) => setReqEmail(e.target.value)} placeholder="vikram@sarvopaya.com" className="input" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-sm">Phone</label>
                  <input type="text" value={reqPhone} onChange={(e) => setReqPhone(e.target.value)} placeholder="+91 98000 00000" className="input" />
                </div>
                <div>
                  <label className="label-sm">Password</label>
                  <input type="password" value={reqPassword} onChange={(e) => setReqPassword(e.target.value)} placeholder="Min 6 chars" className="input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-sm">Role</label>
                  <select value={reqRole} onChange={(e) => setReqRole(e.target.value as UserRole)} className="select">
                    <option value="SALES_EXECUTIVE">Sales Executive</option>
                    <option value="ADMIN">Administrator</option>
                  </select>
                </div>
                <div>
                  <label className="label-sm">Job Title</label>
                  <input type="text" value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} placeholder="Sales Associate" className="input" />
                </div>
              </div>
              <button type="submit" className="btn btn-primary btn-lg w-full">
                <UserPlus className="w-4 h-4" />
                Submit Request
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 justify-center text-xs text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Strictly authorized access only</span>
          </div>
        </div>

        {/* Quick Fill Panel */}
        <div className="bg-white rounded-xl border border-line p-4 space-y-2 shadow-sm">
          <p className="text-xs uppercase font-semibold text-slate-500 tracking-wider">Demo Accounts</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {users.filter((u) => u.status === 'ACTIVE').map((u) => (
              <button key={u.id} type="button" onClick={() => handleQuickFill(u.id)}
                className="p-2.5 bg-page hover:bg-[#EAF3FF] rounded-lg border border-line text-left transition-colors cursor-pointer group">
                <div className="flex items-center gap-2 mb-1">
                  <UserAvatar user={u} size="xs" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-ink group-hover:text-brand transition-colors truncate">{u.name}</span>
                      <span className={`text-xs font-bold px-1.5 rounded shrink-0 ${u.role === 'ADMIN' ? 'bg-blue-100 text-blue-700' : 'bg-slate-200 text-slate-500'}`}>
                        {u.role === 'ADMIN' ? 'Admin' : 'Rep'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="text-xs font-mono text-slate-500 truncate">{u.email}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
