import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiFetch, clearToken, getCachedData, getToken, setToken } from '@/lib/api';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  barCouncilNo: string;
  phone: string;
  upiId?: string;
  chamberAddress: string;
  avatarUrl?: string;
  emailVerified?: boolean;
  role?: 'user' | 'admin';
  accountStatus?: 'active' | 'suspended';
  createdAt?: string | null;
  lastLoginAt?: string | null;
  lastOpenAt?: string | null;
  subscription?: {
    plan:
      | 'trial'
      | 'monthly'
      | 'bimonthly'
      | 'quarterly'
      | 'halfyearly'
      | 'yearly'
      | 'lifetime'
      | 'custom';
    planLabel?: string;
    amountPaid?: number;
    startDate: string | null;
    endDate: string | null;
    notes: string;
    totalDays?: number | null;
  };
  subscriptionState?: 'lifetime' | 'active' | 'expires_today' | 'expiring_3d' | 'expiring_soon' | 'expired';
  daysRemaining?: number | null;
  courts: string[];
  caseTypes: string[];
  stages: string[];
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  loginWithPasskey: (email?: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    verificationToken: string;
    barCouncilNo?: string;
    chamberAddress?: string;
  }) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<UserProfile | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(() => {
    if (typeof window === 'undefined' || !getToken()) return null;
    return getCachedData<{ user: UserProfile }>('/auth/me')?.user ?? null;
  });
  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const token = getToken();
    if (!token) return false;
    return !getCachedData<{ user: UserProfile }>('/auth/me')?.user;
  });

  const refreshUser = useCallback(async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }

    // Instant hydration from persistent cache so reload never stalls on a splash screen
    const cachedMe = getCachedData<{ user: UserProfile }>('/auth/me');
    if (cachedMe?.user) {
      setUser(cachedMe.user);
      setLoading(false);
    }

    try {
      const data = await apiFetch<{ user: UserProfile }>('/auth/me', { cache: 'no-store' });
      setUser(data.user);
    } catch {
      clearToken();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const loginWithPasskey = async (email?: string) => {
    const { startAuthentication } = await import('@simplewebauthn/browser');
    const optRes = await apiFetch<{ options: any; challengeToken: string }>(
      '/auth/passkey/login-options',
      {
        method: 'POST',
        body: JSON.stringify({ email: email?.trim() || '' })
      }
    );
    const assertion = await startAuthentication({ optionsJSON: optRes.options });
    const verifyRes = await apiFetch<{ token: string; user: UserProfile }>(
      '/auth/passkey/login-verify',
      {
        method: 'POST',
        body: JSON.stringify({
          response: assertion,
          challengeToken: optRes.challengeToken
        })
      }
    );
    setToken(verifyRes.token);
    setUser(verifyRes.user);
  };

  const register = async (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    verificationToken: string;
    barCouncilNo?: string;
    chamberAddress?: string;
  }) => {
    const data = await apiFetch<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    setToken(data.token);
    setUser(data.user);
  };

  const logout = () => {
    clearToken();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, loginWithPasskey, register, logout, refreshUser, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
