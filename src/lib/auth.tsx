'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useI18n, type SupportedLang } from '@/i18n';
import { apiRequest, getAccessToken, setAccessToken } from './api';

export interface UserSession {
  id: string;
  fullName: string;
  username?: string | null;
  email: string | null;
  phoneNumber: string | null;
  avatarUrl?: string | null;
  bio?: string;
  preferredLanguage: SupportedLang;
  accountStatus: string;
  isVerified: boolean;
  phoneVerified?: boolean;
  verificationLevel?: number;
  verificationStatus?: string;
  mfaEnabled?: boolean;
  activeRole?: string | null;
  assignedRegion?: string | null;
  departmentCode?: string | null;
  departmentName?: string | null;
  roles: string[];
  permissions?: string[];
}

interface AuthContextValue {
  user: UserSession | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (user: UserSession | null, token?: string | null) => void;
  switchWorkspace: (role: string) => Promise<UserSession>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);
  const { setLang } = useI18n();

  const refreshUser = useCallback(async () => {
    try {
      const me = await apiRequest<UserSession>('/auth/me');
      setUser(me);
      const savedLang = typeof window !== 'undefined' ? localStorage.getItem('ethioagri_lang') : null;
      const hasSavedLang = savedLang === 'en' || savedLang === 'om' || savedLang === 'am';
      if (!hasSavedLang && (me.preferredLanguage === 'en' || me.preferredLanguage === 'om' || me.preferredLanguage === 'am')) {
        setLang(me.preferredLanguage);
      }
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [setLang]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback(
    (nextUser: UserSession | null, token?: string | null) => {
      if (token !== undefined) setAccessToken(token);
      setUser(nextUser);
      if (nextUser) {
        const savedLang = typeof window !== 'undefined' ? localStorage.getItem('ethioagri_lang') : null;
        const hasSavedLang = savedLang === 'en' || savedLang === 'om' || savedLang === 'am';
        if (hasSavedLang) {
          if (token && savedLang !== nextUser.preferredLanguage) {
            void apiRequest('/auth/me/language', {
              method: 'PATCH',
              body: JSON.stringify({ preferredLanguage: savedLang }),
            }).catch(() => {});
          }
        } else if (nextUser.preferredLanguage === 'en' || nextUser.preferredLanguage === 'om' || nextUser.preferredLanguage === 'am') {
          setLang(nextUser.preferredLanguage);
        }
      }
    },
    [setLang],
  );

  const switchWorkspace = useCallback(
    async (role: string) => {
      const updated = await apiRequest<UserSession>('/profiles/me/role-switch', {
        method: 'POST',
        body: JSON.stringify({ role }),
      });
      setUser(updated);
      return updated;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST', body: JSON.stringify({}) });
    } catch {
      // Ignore logout network error
    } finally {
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, setSession, switchWorkspace, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
