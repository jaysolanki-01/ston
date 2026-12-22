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

export const LoginScreen: React.FC = () => {
  const { login, registerAccessRequest } = useAuth();

  const [mode, setMode] = useState<'LOGIN' | 'REQUEST_ACCESS'>('LOGIN');

  // Login Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Request Access Form State
  const [reqName, setReqName] = useState('');
  const [reqEmail, setReqEmail] = useState('');
  const [reqPhone, setReqPhone] = useState('');
  const [reqTitle, setReqTitle] = useState('');
  const [reqPassword, setReqPassword] = useState('');
  const [reqPassword2, setReqPassword2] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setLoading(true);
    const res = await login(email, password);
    if (!res.success) {
      setError(res.error || 'Sign-in failed.');
      setPassword('');
    }
    setLoading(false);
  };

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!reqEmail.trim() || !reqName.trim()) {
      setError('Full name and corporate email are required.');
      return;
    }
    if (reqPassword !== reqPassword2) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const res = await registerAccessRequest({
      name: reqName,
      email: reqEmail,
      phone: reqPhone,
      role: 'SALES_EXECUTIVE',
      title: reqTitle,
      password: reqPassword,
    });
    setLoading(false);

    if (!res.success) {
      setError(res.error || 'Failed to submit request.');
    } else {
      setSuccessMsg(res.message || 'Access request submitted.');
      setReqName(''); setReqEmail(''); setReqPhone(''); setReqTitle('');
      setReqPassword(''); setReqPassword2('');
      setMode('LOGIN');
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
            <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-start gap-2">
              <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {mode === 'LOGIN' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="label">Email <span className="text-red-500">*</span></label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input id="login-email" type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="input pl-9" />
                </div>
              </div>
              <div>
                <label htmlFor="login-password" className="label">Password <span className="text-red-500">*</span></label>
                <div className="relative">
                  <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" />
                  <input id="login-password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    className="input pl-9 pr-10 tabular-nums" />
                  <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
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
                  <input type="tel" autoComplete="tel" value={reqPhone} onChange={(e) => setReqPhone(e.target.value)} placeholder="+91 98000 00000" className="input" />
                </div>
                <div>
                  <label className="label-sm">Job Title</label>
                  <input type="text" value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} placeholder="Sales Associate" className="input" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label-sm">Password *</label>
                  <input type="password" required autoComplete="new-password" minLength={8} value={reqPassword} onChange={(e) => setReqPassword(e.target.value)} placeholder="8+ chars, letters & numbers" className="input" />
                </div>
                <div>
                  <label className="label-sm">Confirm password *</label>
                  <input type="password" required autoComplete="new-password" value={reqPassword2} onChange={(e) => setReqPassword2(e.target.value)} className="input" />
                </div>
              </div>
              <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                <UserPlus className="w-4 h-4" />
                {loading ? 'Submitting...' : 'Submit Request'}
              </button>
            </form>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center gap-1.5 justify-center text-xs text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            <span>Strictly authorized access only</span>
          </div>
        </div>

      </div>
    </div>
  );
};
