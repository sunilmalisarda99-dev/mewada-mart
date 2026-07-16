import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type Role = 'admin' | 'seller' | 'customer';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: Role;
  kyc_status?: string | null;
  store_name?: string | null;
}

interface AuthContextValue {
  token: string | null;
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: any) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);
const TOKEN_KEY = 'mm_token';
const USER_KEY = 'mm_user';

const store = {
  async get(k: string) {
    if (Platform.OS === 'web') return AsyncStorage.getItem(k);
    return SecureStore.getItemAsync(k);
  },
  async set(k: string, v: string) {
    if (Platform.OS === 'web') return AsyncStorage.setItem(k, v);
    return SecureStore.setItemAsync(k, v);
  },
  async del(k: string) {
    if (Platform.OS === 'web') return AsyncStorage.removeItem(k);
    return SecureStore.deleteItemAsync(k);
  },
};

const API = process.env.EXPO_PUBLIC_BACKEND_URL;

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const t = await store.get(TOKEN_KEY);
      const u = await store.get(USER_KEY);
      if (t) setToken(t);
      if (u) try { setUser(JSON.parse(u)); } catch {}
      setLoading(false);
    })();
  }, []);

  const persist = async (t: string, u: AuthUser) => {
    setToken(t); setUser(u);
    await store.set(TOKEN_KEY, t);
    await store.set(USER_KEY, JSON.stringify(u));
  };

  const login = async (email: string, password: string) => {
    const res = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Login failed' }));
      throw new Error(err.detail || 'Login failed');
    }
    const data = await res.json();
    await persist(data.access_token, data.user);
    return data.user as AuthUser;
  };

  const register = async (payload: any) => {
    const res = await fetch(`${API}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Register failed' }));
      throw new Error(err.detail || 'Register failed');
    }
    const data = await res.json();
    await persist(data.access_token, data.user);
    return data.user as AuthUser;
  };

  const logout = async () => {
    setToken(null); setUser(null);
    await store.del(TOKEN_KEY); await store.del(USER_KEY);
  };

  const refreshMe = useCallback(async () => {
    // Re-read persisted token/user in case OTP path just wrote them directly
    const t = await store.get(TOKEN_KEY);
    const u = await store.get(USER_KEY);
    if (t) setToken(t);
    if (u) try { setUser(JSON.parse(u)); } catch {}
    if (!t) return;
    const res = await fetch(`${API}/api/auth/me`, {
      headers: { Authorization: `Bearer ${t}` },
    });
    if (res.ok) {
      const nu = await res.json();
      setUser(nu);
      await store.set(USER_KEY, JSON.stringify(nu));
    }
  }, []);

  return (
    <AuthContext.Provider value={{ token, user, loading, login, register, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const c = useContext(AuthContext);
  if (!c) throw new Error('useAuth must be within AuthProvider');
  return c;
};

export const apiFetch = async (token: string | null, path: string, opts: RequestInit = {}) => {
  const headers: any = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API}${path}`, { ...opts, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: `HTTP ${res.status}` }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
};
