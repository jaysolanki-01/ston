import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole, UserStatus } from '../types';
import { INITIAL_USERS } from '../data/mockData';
import { generateTempPassword, hashPassword, passwordProblem, verifyPassword } from '../utils/password';
import { isSupabaseEnabled } from '../lib/supabase';
import { SupabaseAuthProvider } from './SupabaseAuthProvider';

export interface AuthContextType {
  /** true while the saved session is being restored (Supabase mode) */
  authLoading?: boolean;
  /** admin "view as user" only works in local mode (Supabase access rules are enforced by the database) */
  canImpersonate?: boolean;
  currentUser: User | null;
  users: User[];
  pendingUsers: User[];
  isAdmin: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  registerAccessRequest: (data: {
    name: string;
    email: string;
    phone: string;
    role: UserRole;
    title: string;
    password: string;
  }) => Promise<{ success: boolean; message?: string; error?: string }>;
  approveUser: (userId: string) => void | Promise<void>;
  rejectUser: (userId: string) => void | Promise<void>;
  /** Admin-only: view the app as another active user (support / testing). */
  switchUser: (userId: string) => void;
  updateUserCredentials: (
    userId: string,
    updates: {
      name?: string;
      email?: string;
      phone?: string;
      role?: UserRole;
      title?: string;
      username?: string;
      password?: string;
      status?: UserStatus;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  /** Admin-only. If no password is given, a random temporary one is generated and returned once. */
  createUser: (userData: {
    name: string;
    email: string;
    username?: string;
    password?: string;
    phone: string;
    role: UserRole;
    title: string;
    avatar?: string;
  }) => Promise<{ user: User; tempPassword?: string }>;
  /** Admin-only: issue a new random temporary password (returned once; user must change it at next sign-in). */
  resetPassword: (userId: string) => Promise<string | null>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  deleteUser: (userId: string) => void | Promise<void>;
  updateCurrentUserProfile: (profile: Partial<User>) => void | Promise<void>;
  logout: () => void | Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ATTEMPTS_KEY = 'ston_login_attempts';
const MAX_ATTEMPTS = 5;
const LOCK_MS = 60_000;

type Attempts = Record<string, { count: number; until: number }>;
const readAttempts = (): Attempts => {
  try { return JSON.parse(localStorage.getItem(ATTEMPTS_KEY) || '{}'); } catch { return {}; }
};
const writeAttempts = (a: Attempts) => localStorage.setItem(ATTEMPTS_KEY, JSON.stringify(a));

const GENERIC_LOGIN_ERROR = 'Invalid email or password.';

const LocalAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [users, setUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('sarvopaya_users');
    if (!saved) return INITIAL_USERS;
    try {
      const parsed: User[] = JSON.parse(saved);
      return parsed.map((u) => {
        const seed = INITIAL_USERS.find((init) => init.id === u.id);
        const next: User = {
          ...u,
          status: u.status || 'ACTIVE',
          email: u.email || seed?.email || '',
          username: u.username || (u.email || '').split('@')[0],
        };
        // Users who never had a credential (no hash, no legacy password) take the seed's hash if they are a seed user.
        if (!next.passwordHash && !next.password && seed?.passwordHash) {
          next.passwordHash = seed.passwordHash;
          next.passwordSalt = seed.passwordSalt;
        }
        return next;
      });
    } catch {
      return INITIAL_USERS;
    }
  });

  // Signed-in user ID. null = signed out. There is intentionally NO default: visitors must sign in.
  const [currentUserId, setCurrentUserId] = useState<string | null>(() =>
    localStorage.getItem('sarvopaya_active_user_id')
  );

  const currentUser = currentUserId ? users.find((u) => u.id === currentUserId) || null : null;
  const isAuthenticated = !!currentUser && currentUser.status === 'ACTIVE';
  const isAdmin = isAuthenticated && currentUser?.role === 'ADMIN';

  const pendingUsers = users.filter((u) => u.status === 'PENDING_APPROVAL');

  useEffect(() => {
    localStorage.setItem('sarvopaya_users', JSON.stringify(users));
  }, [users]);

  useEffect(() => {
    if (currentUserId) localStorage.setItem('sarvopaya_active_user_id', currentUserId);
    else localStorage.removeItem('sarvopaya_active_user_id');
  }, [currentUserId]);

  // One-time migration: replace any legacy plaintext passwords in storage with salted hashes.
  useEffect(() => {
    const legacy = users.filter((u) => u.password);
    if (legacy.length === 0) return;
    let cancelled = false;
    (async () => {
      const hashed = await Promise.all(
        legacy.map(async (u) => ({ id: u.id, ...(await hashPassword(u.password as string)) }))
      );
      if (cancelled) return;
      setUsers((prev) =>
        prev.map((u) => {
          const h = hashed.find((x) => x.id === u.id);
          if (!h || !u.password) return u;
          const { password: _drop, ...rest } = u;
          return { ...rest, passwordHash: h.passwordHash, passwordSalt: h.passwordSalt };
        })
      );
    })();
    return () => { cancelled = true; };
  }, [users]);

  /** Sign in. Errors are deliberately generic until the password is verified (no account probing). */
  const login = async (emailInput: string, pass: string): Promise<{ success: boolean; error?: string }> => {
    const cleanEmail = emailInput.trim().toLowerCase();
    if (!cleanEmail || !pass) return { success: false, error: 'Enter your email and password.' };

    const attempts = readAttempts();
    const rec = attempts[cleanEmail];
    if (rec && rec.until > Date.now()) {
      const secs = Math.ceil((rec.until - Date.now()) / 1000);
      return { success: false, error: `Too many failed attempts. Try again in ${secs}s.` };
    }

    const userMatch = users.find(
      (u) => u.email.toLowerCase() === cleanEmail || (u.username || '').toLowerCase() === cleanEmail
    );

    // Legacy plaintext (only exists for a moment before migration runs)
    let ok = false;
    if (userMatch?.passwordHash && userMatch.passwordSalt) {
      ok = await verifyPassword(pass, userMatch.passwordHash, userMatch.passwordSalt);
    } else if (userMatch?.password) {
      ok = userMatch.password === pass;
    } else {
      // burn comparable time for unknown users / users without a credential
      await hashPassword(pass);
    }

    if (!userMatch || !ok) {
      const count = (rec?.count || 0) + 1;
      attempts[cleanEmail] = { count, until: count >= MAX_ATTEMPTS ? Date.now() + LOCK_MS : 0 };
      if (count >= MAX_ATTEMPTS) attempts[cleanEmail].count = 0;
      writeAttempts(attempts);
      return { success: false, error: GENERIC_LOGIN_ERROR };
    }

    // Password is correct — now it is safe to explain account state.
    if (userMatch.status === 'PENDING_APPROVAL') {
      return { success: false, error: 'Your access request is awaiting Administrator approval. You can sign in once it is approved.' };
    }
    if (userMatch.status === 'INACTIVE') {
      return { success: false, error: 'This account has been deactivated by the Administrator.' };
    }

    delete attempts[cleanEmail];
    writeAttempts(attempts);

    setUsers((prev) => prev.map((u) => (u.id === userMatch.id ? { ...u, lastLogin: new Date().toISOString() } : u)));
    setCurrentUserId(userMatch.id);
    return { success: true };
  };

  /** Self-service access request. The account stays locked until an Administrator approves it. */
  const registerAccessRequest: AuthContextType['registerAccessRequest'] = async (data) => {
    const cleanEmail = data.email.trim().toLowerCase();
    if (!cleanEmail) return { success: false, error: 'Corporate email is mandatory.' };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid corporate email address.' };
    }
    const problem = passwordProblem(data.password || '');
    if (problem) return { success: false, error: problem };

    const existing = users.find((u) => u.email.toLowerCase() === cleanEmail);
    if (existing) {
      return {
        success: false,
        error:
          existing.status === 'PENDING_APPROVAL'
            ? 'An access request for this email is already awaiting Administrator approval.'
            : 'An account with this email already exists. Please sign in.',
      };
    }

    const newUser: User = {
      id: `user-${Date.now()}`,
      name: data.name.trim(),
      email: cleanEmail,
      username: cleanEmail.split('@')[0],
      ...(await hashPassword(data.password)),
      phone: data.phone || '',
      // Self-registration can never grant admin rights; an Administrator assigns roles on approval.
      role: 'SALES_EXECUTIVE',
      title: data.title || 'Sales Representative',
      avatar: '',
      status: 'PENDING_APPROVAL',
      requestedAt: new Date().toISOString(),
    };

    setUsers((prev) => [...prev, newUser]);
    return {
      success: true,
      message: 'Access request submitted. Your account stays locked until an Administrator approves it.',
    };
  };

  const approveUser = (userId: string) => {
    if (!isAdmin) return;
    setUsers((prev) =>
      prev.map((u) =>
        u.id !== userId
          ? u
          : { ...u, status: 'ACTIVE', approvedBy: currentUser?.name || 'Admin', approvedAt: new Date().toISOString() }
      )
    );
  };

  const rejectUser = (userId: string) => {
    if (!isAdmin) return;
    setUsers((prev) => prev.filter((u) => u.id !== userId));
  };

  const switchUser = (userId: string) => {
    if (!isAdmin) return;
    const target = users.find((u) => u.id === userId);
    if (target && target.status === 'ACTIVE') setCurrentUserId(target.id);
  };

  const updateUserCredentials: AuthContextType['updateUserCredentials'] = async (userId, updates) => {
    if (!isAdmin) return { success: false, error: 'Only an Administrator can edit users.' };
    const { password, ...rest } = updates;
    let cred: { passwordHash?: string; passwordSalt?: string; mustChangePassword?: boolean } = {};
    if (password) {
      const problem = passwordProblem(password);
      if (problem) return { success: false, error: problem };
      cred = { ...(await hashPassword(password)), mustChangePassword: true };
    }
    setUsers((prev) =>
      prev.map((u) =>
        u.id !== userId
          ? u
          : { ...u, ...rest, ...cred, email: rest.email ? rest.email.trim().toLowerCase() : u.email }
      )
    );
    return { success: true };
  };

  const createUser: AuthContextType['createUser'] = async (userData) => {
    if (!isAdmin) throw new Error('Only an Administrator can create users.');
    const cleanEmail = userData.email.trim().toLowerCase();
    if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
      throw new Error('An account with this email already exists.');
    }
    let tempPassword: string | undefined;
    let plain = userData.password;
    if (plain) {
      const problem = passwordProblem(plain);
      if (problem) throw new Error(problem);
    } else {
      plain = tempPassword = generateTempPassword();
    }
    const newUser: User = {
      id: `user-${Date.now()}`,
      name: userData.name,
      email: cleanEmail,
      username: (userData.username || cleanEmail.split('@')[0]).trim().toLowerCase(),
      ...(await hashPassword(plain)),
      mustChangePassword: true,
      phone: userData.phone,
      role: userData.role,
      title: userData.title,
      avatar: userData.avatar || '',
      status: 'ACTIVE',
      approvedBy: currentUser?.name || 'Admin',
      approvedAt: new Date().toISOString(),
    };
    setUsers((prev) => [...prev, newUser]);
    return { user: newUser, tempPassword };
  };

  const resetPassword: AuthContextType['resetPassword'] = async (userId) => {
    if (!isAdmin) return null;
    const temp = generateTempPassword();
    const h = await hashPassword(temp);
    setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, ...h, mustChangePassword: true } : u)));
    return temp;
  };

  const changePassword: AuthContextType['changePassword'] = async (currentPassword, newPassword) => {
    if (!currentUser) return { success: false, error: 'Not signed in.' };
    const okCurrent =
      currentUser.passwordHash && currentUser.passwordSalt
        ? await verifyPassword(currentPassword, currentUser.passwordHash, currentUser.passwordSalt)
        : currentUser.password === currentPassword;
    if (!okCurrent) return { success: false, error: 'Current password is incorrect.' };
    const problem = passwordProblem(newPassword);
    if (problem) return { success: false, error: problem };
    if (newPassword === currentPassword) return { success: false, error: 'Choose a different password.' };
    const h = await hashPassword(newPassword);
    setUsers((prev) =>
      prev.map((u) => {
        if (u.id !== currentUser.id) return u;
        const { password: _drop, ...rest } = u;
        return { ...rest, ...h, mustChangePassword: false };
      })
    );
    return { success: true };
  };

  const deleteUser = (userId: string) => {
    if (!isAdmin) return;
    if (userId === 'user-admin') {
      alert('Cannot delete the root Administrator account.');
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== userId));
    if (currentUserId === userId) setCurrentUserId(null);
  };

  const updateCurrentUserProfile = (profile: Partial<User>) => {
    if (!currentUser) return;
    // Profile edits can never change role, status or credentials.
    const { role: _r, status: _s, passwordHash: _h, passwordSalt: _ps, password: _p, ...safe } = profile;
    setUsers((prev) => prev.map((u) => (u.id === currentUser.id ? { ...u, ...safe } : u)));
  };

  const logout = () => {
    setCurrentUserId(null);
  };

  return (
    <AuthContext.Provider
      value={{
        canImpersonate: true,
        currentUser,
        users,
        pendingUsers,
        isAdmin,
        isAuthenticated,
        login,
        registerAccessRequest,
        approveUser,
        rejectUser,
        switchUser,
        updateUserCredentials,
        createUser,
        resetPassword,
        changePassword,
        deleteUser,
        updateCurrentUserProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

/** Supabase accounts when VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are set, otherwise the original browser-only accounts. */
export const AuthProvider = isSupabaseEnabled ? SupabaseAuthProvider : LocalAuthProvider;

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
