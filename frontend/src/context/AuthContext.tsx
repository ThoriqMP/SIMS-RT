import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '../lib/api';
import { RtSettings, User } from '../types';

interface AuthContextValue {
  user: User | null;
  settings: RtSettings | null;
  loading: boolean;
  login: (identifier: string, password: string) => Promise<void>;
  register: (payload: { nik?: string; no_wa?: string; nama: string; password: string }) => Promise<{ linkedWarga: boolean }>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [settings, setSettings] = useState<RtSettings | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<{ user: User; settings: RtSettings }>('/auth/me');
      setUser(data.user);
      setSettings(data.settings);
    } catch {
      setToken(null);
      setUser(null);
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
  };

  const register = async (payload: { nik?: string; no_wa?: string; nama: string; password: string }) => {
    const data = await apiFetch<{ token: string; user: User; linkedWarga: boolean }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    setToken(data.token);
    setUser(data.user);
    await refreshProfile();
    return { linkedWarga: data.linkedWarga };
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, settings, loading, login, register, logout, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
