'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useSession } from '@whitebank/ui/session';
import { landing } from '@/lib/links';

export default function Home() {
  const { user, ready } = useSession();
  const router = useRouter();
  useEffect(() => {
    if (ready) router.replace(user ? landing(user.role) : '/login');
  }, [ready, user, router]);
  return null;
}
