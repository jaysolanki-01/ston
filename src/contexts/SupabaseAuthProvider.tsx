import React, { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { User } from '../types';
import { passwordProblem } from '../utils/password';
import { sb } from '../lib/supabase';
import { AuthContext, type AuthContextType } from './AuthContext';

type ProfileRow = {
  id: string; email: string; name: string; phone: string; title: string; username: string | null;
  avatar: string; role: User['role']; status: User['status']; must_change_password: boolean;
  approved_by: string | null; approved_at: string | null; requested_at: string | null; last_login: string | null;
};

const toUser = (p: ProfileRow): User => ({
  id: p.id,
  name: p.name,
  email: p.email,
  phone: p.phone ?? '',
  title: p.title ?? '',
  username: p.username || p.email.split('@')[0],
  avatar: p.avatar ?? '',
  role: p.role,
  status: p.status,
  mustChangePassword: p.must_change_password,
  approvedBy: p.approved_by ?? undefined,
  approvedAt: p.approved_at ?? undefined,
  requestedAt: p.requested_at ?? undefined,
  lastLogin: p.last_login ?? undefined,
});

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

/** Calls the admin-only Edge Function (service-role key lives on the server, never in the browser). */
async function adminCall<T = any>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb().functions.invoke('admin-users', { body });
  if (error) {
    // Edge Function errors carry the server message in the response body.
    let msg = error.message;
    try { const j = await (error as any).context?.json?.(); if (j?.error) msg = j.error; } catch { /* keep message */ }
    throw new Error(msg);
  }
  if ((data as any)?.error) throw new Error((data as any).error);
  return data as T;
}

export const SupabaseAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [users, setUsers] = useState<User[]>([]);
  const [profilesReady, setProfilesReady] = useState(false);

  // Restore + follow the session
  useEffect(() => {
    sb().auth.getSession().then(({ data }) => { setSession(data.session); setAuthLoading(false); });
    const { data: sub } = sb().auth.onAuthStateChange((_event, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  const loadProfiles = useCallback(async () => {
    const { data, error } = await sb().from('profiles').select('*').order('requested_at', { ascending: true });
    if (error) { console.error('[auth] could not load profiles', error); return; }
    setUsers((data as ProfileRow[]).map(toUser));
    setProfilesReady(true);
  }, []);

  // Profiles for the signed-in user (team list for admins, active colleagues for reps), kept live
  const uid = session?.user.id;
  useEffect(() => {
    if (!uid) { setUsers([]); setProfilesReady(false); return; }
    void loadProfiles();
    const channel = sb()
      .channel('rt-profiles')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () => void loadProfiles())
      .subscribe();
    return () => { void sb().removeChannel(channel); };
  }, [uid, loadProfiles]);

  const me = uid ? users.find((u) => u.id === uid) ?? null : null;
  const currentUser = me && me.status === 'ACTIVE' ? me : null;
  const isAuthenticated = !!currentUser;
  const isAdmin = isAuthenticated && currentUser!.role === 'ADMIN';
  const pendingUsers = users.filter((u) => u.status === 'PENDING_APPROVAL');

  // An account that is signed in but not active (pending / deactivated) is signed straight back out.
  useEffect(() => {
    if (profilesReady && uid && me && me.status !== 'ACTIVE') void sb().auth.signOut();
  }, [profilesReady, uid, me]);

  const login: AuthContextType['login'] = async (emailInput, pass) => {
    const email = emailInput.trim().toLowerCase();
    const { data, error } = await sb().auth.signInWithPassword({ email, password: pass });
    if (error || !data.user) {
      const msg = error?.message ?? '';
      if (/too many|rate/i.test(msg)) return { success: false, error: 'Too many attempts. Please wait a minute and try again.' };
      // Supabase only returns this once the password was right, so it does not reveal whether an account exists.
      if (/not confirmed/i.test(msg)) return { success: false, error: 'Email not confirmed yet. Ask your Administrator to confirm your account.' };
      if (/fetch|network|failed to/i.test(msg)) return { success: false, error: 'Cannot reach the server. Check your connection and try again.' };
      return { success: false, error: GENERIC_LOGIN_ERROR };
    }
    const { data: p } = await sb().from('profiles').select('status').eq('id', data.user.id).single();
    if (!p || p.status !== 'ACTIVE') {
      await sb().auth.signOut();
      return {
        success: false,
        error: p?.status === 'PENDING_APPROVAL'
          ? 'Your account is waiting for Administrator approval.'
          : 'This account is not active. Contact your Administrator.',
      };
    }
    void sb().from('profiles').update({ last_login: new Date().toISOString() }).eq('id', data.user.id);
    return { success: true };
  };

  const registerAccessRequest: AuthContextType['registerAccessRequest'] = async (d) => {
    const problem = passwordProblem(d.password);
    if (problem) return { success: false, error: problem };
    const { error } = await sb().auth.signUp({
      email: d.email.trim().toLowerCase(),
      password: d.password,
      options: { data: { name: d.name, phone: d.phone, title: d.title } },
    });
    if (error) return { success: false, error: /registered|exists/i.test(error.message) ? 'An account with this email already exists.' : error.message };
    await sb().auth.signOut(); // never stay signed in as a pending account
    return {
      success: true,
      message: 'Access request submitted. Your account stays locked until an Administrator approves it.',
    };
  };

  const approveUser = async (userId: string) => {
    if (!isAdmin) return;
    const { error } = await sb().from('profiles').update({
      status: 'ACTIVE', approved_by: currentUser?.name || 'Admin', approved_at: new Date().toISOString(),
    }).eq('id', userId);
    if (error) console.error(error);
    await loadProfiles();
  };

  const rejectUser = async (userId: string) => {
    if (!isAdmin) return;
    try { await adminCall({ action: 'delete', userId }); } catch (e) { console.error(e); }
    await loadProfiles();
  };

  const updateUserCredentials: AuthContextType['updateUserCredentials'] = async (userId, updates) => {
    if (!isAdmin) return { success: false, error: 'Only an Administrator can edit users.' };
    try {
      const { password, email, ...rest } = updates;
      if (password) {
        const problem = passwordProblem(password);
        if (problem) return { success: false, error: problem };
        await adminCall({ action: 'reset-password', userId, password });
      }
      if (email) {
        const clean = email.trim().toLowerCase();
        const current = users.find((u) => u.id === userId);
        if (current && current.email !== clean) await adminCall({ action: 'update-email', userId, email: clean });
      }
      const patch: Record<string, unknown> = {};
      if (rest.name !== undefined) patch.name = rest.name;
      if (rest.phone !== undefined) patch.phone = rest.phone;
      if (rest.role !== undefined) patch.role = rest.role;
      if (rest.title !== undefined) patch.title = rest.title;
      if (rest.username !== undefined) patch.username = rest.username;
      if (rest.status !== undefined) patch.status = rest.status;
      if (Object.keys(patch).length) {
        const { error } = await sb().from('profiles').update(patch).eq('id', userId);
        if (error) return { success: false, error: error.message };
      }
      await loadProfiles();
      return { success: true };
    } catch (e) {
      return { success: false, error: e instanceof Error ? e.message : 'Could not update user.' };
    }
  };

  const createUser: AuthContextType['createUser'] = async (userData) => {
    if (!isAdmin) throw new Error('Only an Administrator can create users.');
    const res = await adminCall<{ profile: ProfileRow; tempPassword?: string }>({ action: 'create', ...userData });
    await loadProfiles();
    return { user: toUser(res.profile), tempPassword: res.tempPassword };
  };

  const resetPassword: AuthContextType['resetPassword'] = async (userId) => {
    if (!isAdmin) return null;
    const res = await adminCall<{ tempPassword?: string }>({ action: 'reset-password', userId });
    return res.tempPassword ?? null;
  };

  const changePassword: AuthContextType['changePassword'] = async (currentPassword, newPassword) => {
    if (!currentUser) return { success: false, error: 'Not signed in.' };
    const problem = passwordProblem(newPassword);
    if (problem) return { success: false, error: problem };
    if (newPassword === currentPassword) return { success: false, error: 'Choose a different password.' };
    // Re-verify the current password before allowing a change.
    const { error: verr } = await sb().auth.signInWithPassword({ email: currentUser.email, password: currentPassword });
    if (verr) return { success: false, error: 'Current password is incorrect.' };
    const { error } = await sb().auth.updateUser({ password: newPassword });
    if (error) return { success: false, error: error.message };
    await sb().from('profiles').update({ must_change_password: false }).eq('id', currentUser.id);
    await loadProfiles();
    return { success: true };
  };

  const deleteUser = async (userId: string) => {
    if (!isAdmin) return;
    try { await adminCall({ action: 'delete', userId }); } catch (e) { alert(e instanceof Error ? e.message : 'Could not delete user.'); }
    await loadProfiles();
  };

  const updateCurrentUserProfile = async (profile: Partial<User>) => {
    if (!currentUser) return;
    const patch: Record<string, unknown> = {};
    if (profile.name !== undefined) patch.name = profile.name;
    if (profile.phone !== undefined) patch.phone = profile.phone;
    if (profile.title !== undefined) patch.title = profile.title;
    if (profile.avatar !== undefined) patch.avatar = profile.avatar;
    if (!Object.keys(patch).length) return;
    await sb().from('profiles').update(patch).eq('id', currentUser.id);
    await loadProfiles();
  };

  const logout = async () => { await sb().auth.signOut(); };

  return (
    <AuthContext.Provider
      value={{
        authLoading: authLoading || (!!uid && !profilesReady),
        canImpersonate: false,
        currentUser, users, pendingUsers, isAdmin, isAuthenticated,
        login, registerAccessRequest, approveUser, rejectUser,
        switchUser: () => { /* not available: access is enforced by the database */ },
        updateUserCredentials, createUser, resetPassword, changePassword,
        deleteUser, updateCurrentUserProfile, logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
