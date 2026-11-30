'use client';
import { useRouter } from 'next/navigation';
import { createContext, useContext, useEffect, useState } from 'react';
import { api, session } from './api';
import type { User } from './types';

interface Ctx { user: User | null; ready: boolean; login: (email: string, password: string) => Promise<User>; logout: () => void }
const SessionCtx = createContext<Ctx | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    // Read the stored session only after mount: sessionStorage does not exist during server render, so reading it in state init would mismatch hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration from sessionStorage, see comment above
    setUser(session.user());
    setReady(true);
  }, []);
  const login = async (email: string, password: string) => {
    const res = await api<{ accessToken: string; user: User }>('/auth/login', { method: 'POST', body: { email, password } });
    session.save(res.accessToken, res.user);
    setUser(res.user);
    return res.user;
  };
  const logout = () => {
    session.clear();
    setUser(null);
  };
  return <SessionCtx.Provider value={{ user, ready, login, logout }}>{children}</SessionCtx.Provider>;
}

export function useSession() {
  const c = useContext(SessionCtx);
  if (!c) throw new Error('useSession outside SessionProvider');
  return c;
}

/** Client-side redirect to /login when signed out. Cosmetic only: the API enforces access. */
export function useRequireUser(): User | null {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready && !user) router.replace('/login');
  }, [ready, user, router]);
  return user;
}
