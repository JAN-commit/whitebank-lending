'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { LANDING } from '@/lib/queues';
import { useSession } from '@whitebank/ui/session';

export default function Home() {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    const to = user ? LANDING[user.role] : '/login';
    if (/^https?:\/\//.test(to)) window.location.assign(to); else router.replace(to);
  }, [ready, user, router]);
  return null;
}
