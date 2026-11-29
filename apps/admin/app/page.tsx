'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Landing } from '@whitebank/ui/landing';
import { useSession } from '@whitebank/ui/session';
import { Skeleton } from '@whitebank/ui/ui';
import { landing } from '@/lib/links';

/** Admin console root: the public landing page when signed out (sign-in here), the simulators when signed in. */
export default function Home() {
  const { user, ready } = useSession();
  const router = useRouter();
  const to = user ? landing(user.role) : null;
  useEffect(() => {
    if (ready && to) router.replace(to);
  }, [ready, to, router]);
  if (!ready || to) return <Skeleton rows={3} label="Opening the admin console" />;
  return <Landing signInHref="/login" />;
}
