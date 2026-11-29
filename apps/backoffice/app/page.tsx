'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Landing } from '@whitebank/ui/landing';
import { useSession } from '@whitebank/ui/session';
import { Skeleton } from '@whitebank/ui/ui';
import { rootTarget } from '@/lib/root';

/** Back office root: the public landing page when signed out, Home when signed in (spec public-landing). */
export default function Root() {
  const { user, ready } = useSession();
  const router = useRouter();
  const target = rootTarget(user);
  const redirectTo = target.kind === 'redirect' ? target.to : null;
  useEffect(() => {
    if (ready && redirectTo) router.replace(redirectTo);
  }, [ready, redirectTo, router]);
  if (!ready || target.kind === 'redirect') return <Skeleton rows={3} label="Opening the back office" />;
  return <Landing signInHref={target.signInHref} />;
}
