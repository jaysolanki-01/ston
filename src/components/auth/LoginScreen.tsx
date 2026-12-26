import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  Eye,
  EyeOff,
  UserPlus,
  Clock,
  CheckCircle2,
  ShieldAlert,
  KanbanSquare,
  CalendarCheck,
  Users,
  TrendingUp,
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
  const [capsOn, setCapsOn] = useState(false);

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

  const switchMode = (m: 'LOGIN' | 'REQUEST_ACCESS') => { setMode(m); setError(null); setSuccessMsg(null); };

  const POINTS = [
    { icon: KanbanSquare, title: 'See every deal at a glance', text: 'A visual pipeline from first call to closed-won.' },
    { icon: CalendarCheck, title: 'Never miss a follow-up', text: 'A daily agenda of calls, meetings and overdue tasks.' },
    { icon: Users, title: 'One shared view for the team', text: 'Everyone works from the same live data.' },
  ];

  return (
    <div className="min-h-screen grid lg:grid-cols-[1.05fr_1fr] bg-white">
      {/* ───────── Brand panel (large screens) ───────── */}
      <aside
        className="relative hidden lg:flex flex-col justify-between overflow-hidden p-12 xl:p-16 text-white
                   bg-[linear-gradient(145deg,#0B1730_0%,#0A3A8C_58%,#0878F9_130%)]"
        aria-hidden="false"
      >
        {/* soft decorative glow + grid */}
        <div className="pointer-events-none absolute -top-32 -right-32 h-[28rem] w-[28rem] rounded-full bg-brand/30 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[26rem] w-[26rem] rounded-full bg-sky-400/20 blur-3xl" aria-hidden="true" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)', backgroundSize: '44px 44px' }}
          aria-hidden="true"
        />

        <div className="relative inline-flex w-fit items-center rounded-xl bg-white px-4 py-2.5 shadow-lg shadow-black/20">
          <SarvopayaLogo variant="horizontal" className="max-w-[150px]" />
        </div>

        <div className="relative max-w-xl">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-sky-100 ring-1 ring-white/15">
            <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> Sales operating system
          </p>
          <h1 className="text-4xl xl:text-5xl font-bold leading-[1.1] tracking-tight">
            Close more deals,<br /> together.
          </h1>
          <p className="mt-4 text-base text-sky-100/90 max-w-md">
            Leads, follow-ups, meetings and pipeline in one calm, fast workspace built for your sales team.
          </p>

          <ul className="mt-10 space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex items-start gap-4">
                <span className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
                  <Icon className="h-5 w-5 text-sky-200" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{title}</span>
                  <span className="block text-sm text-sky-100/80">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-xs text-sky-100/70">© {new Date().getFullYear()} Sarvopaya Private Limited. All rights reserved.</p>
      </aside>

      {/* ───────── Form panel ───────── */}
      <main className="flex min-h-screen flex-col justify-start bg-page lg:bg-white px-5 pb-10 pt-[10vh] sm:px-10 sm:pt-[14vh] lg:pt-[16vh]">
        <div className="mx-auto w-full max-w-[420px]">
          {/* Logo on small screens (the brand panel is hidden there) */}
          <div className="mb-8 flex justify-center lg:hidden">
            <SarvopayaLogo variant="horizontal" className="max-w-[170px]" />
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-ink">
            {mode === 'LOGIN' ? 'Welcome back' : 'Request access'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {mode === 'LOGIN' ? 'Sign in to your STON workspace.' : 'Tell us who you are. An administrator will approve your account.'}
          </p>

          {/* Tabs */}
          <div role="tablist" aria-label="Sign in or request access" className="mt-6 flex border-b border-line">
            {([['LOGIN', 'Sign In'], ['REQUEST_ACCESS', 'Request Access']] as const).map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => switchMode(m)}
                className={`-mb-px border-b-2 px-1 pb-3 pt-1 mr-6 text-sm font-semibold transition-colors cursor-pointer ${
                  mode === m ? 'border-brand text-brand' : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-6 space-y-4">
            {error && (
              <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-800 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-red-500 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{successMsg}</span>
              </div>
            )}

            {mode === 'LOGIN' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="label">Email</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
                    <input id="login-email" type="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@company.com" className="input pl-9" />
                  </div>
                </div>
                <div>
                  <label htmlFor="login-password" className="label">Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 absolute left-3 top-2.5 text-slate-500" aria-hidden="true" />
                    <input id="login-password" type={showPassword ? 'text' : 'password'} required autoComplete="current-password" value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onKeyUp={(e) => setCapsOn(e.getModifierState('CapsLock'))}
                      onBlur={() => setCapsOn(false)}
                      placeholder="Enter your password"
                      className="input pl-9 pr-10" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-2.5 text-slate-500 hover:text-slate-700 cursor-pointer">
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {capsOn && <p className="mt-1.5 text-xs font-medium text-amber-700" role="status">Caps Lock is on.</p>}
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                  {loading ? 'Signing in…' : 'Sign In'}
                  {!loading && <ArrowRight className="w-4 h-4" aria-hidden="true" />}
                </button>
                <p className="text-center text-xs text-slate-500">
                  Forgot your password? Ask your administrator to reset it.
                </p>
              </form>
            ) : (
              <form onSubmit={handleRequestAccess} className="space-y-3">
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-xs text-amber-800 flex gap-2">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Admin approval required. You can sign in once your request is approved.</span>
                </div>
                <div>
                  <label htmlFor="req-name" className="label-sm">Full name *</label>
                  <input id="req-name" type="text" required autoComplete="name" value={reqName} onChange={(e) => setReqName(e.target.value)} placeholder="Vikram Batra" className="input" />
                </div>
                <div>
                  <label htmlFor="req-email" className="label-sm">Work email *</label>
                  <input id="req-email" type="email" required autoComplete="email" value={reqEmail} onChange={(e) => setReqEmail(e.target.value)} placeholder="vikram@sarvopaya.com" className="input" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="req-phone" className="label-sm">Phone</label>
                    <input id="req-phone" type="tel" autoComplete="tel" value={reqPhone} onChange={(e) => setReqPhone(e.target.value)} placeholder="+91 98000 00000" className="input" />
                  </div>
                  <div>
                    <label htmlFor="req-title" className="label-sm">Job title</label>
                    <input id="req-title" type="text" value={reqTitle} onChange={(e) => setReqTitle(e.target.value)} placeholder="Sales Associate" className="input" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="req-pass" className="label-sm">Password *</label>
                    <input id="req-pass" type="password" required autoComplete="new-password" minLength={8} value={reqPassword} onChange={(e) => setReqPassword(e.target.value)} placeholder="8+ letters & numbers" className="input" />
                  </div>
                  <div>
                    <label htmlFor="req-pass2" className="label-sm">Confirm password *</label>
                    <input id="req-pass2" type="password" required autoComplete="new-password" value={reqPassword2} onChange={(e) => setReqPassword2(e.target.value)} className="input" />
                  </div>
                </div>
                <button type="submit" disabled={loading} className="btn btn-primary btn-lg w-full">
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  {loading ? 'Submitting…' : 'Submit Request'}
                </button>
              </form>
            )}
          </div>

          <div className="mt-8 flex items-center justify-center gap-1.5 text-xs text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-hidden="true" />
            <span>Authorized users only.</span>
          </div>
        </div>
      </main>
    </div>
  );
};
