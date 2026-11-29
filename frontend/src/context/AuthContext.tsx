import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';
import { RtSettings, User } from '../types';

interface AuthContextValue {
  user: User | null;
  warga: Record<string, any> | null;
  kk: Record<string, any> | null;
  settings: RtSettings | null;
  loading: boolean;
  showDemoNotice: boolean;
  dismissDemoNotice: () => void;
  login: (identifier: string, password: string) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [warga, setWarga] = useState<Record<string, any> | null>(null);
  const [kk, setKk] = useState<Record<string, any> | null>(null);
  const [settings, setSettings] = useState<RtSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [showDemoNotice, setShowDemoNotice] = useState(false);

  const dismissDemoNotice = () => setShowDemoNotice(false);

  const refreshProfile = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setWarga(null);
      setKk(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{
        user: User;
        warga: Record<string, any> | null;
        kk: Record<string, any> | null;
        settings: RtSettings;
      }>('/auth/me');
      setUser(data.user);
      setWarga(data.warga || null);
      setKk(data.kk || null);
      setSettings(data.settings);
    } catch {
      setToken(null);
      setUser(null);
      setWarga(null);
      setKk(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshProfile();
  }, []);

  const login = async (identifier: string, password: string) => {
    const data = await apiFetch<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifier, password }),
    });
    setToken(data.token);
    setUser(data.user);
    await refreshProfile();
    setShowDemoNotice(true);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    setWarga(null);
    setKk(null);
    setShowDemoNotice(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        warga,
        kk,
        settings,
        loading,
        showDemoNotice,
        dismissDemoNotice,
        login,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
