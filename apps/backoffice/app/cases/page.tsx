'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Old list URL: the queues now live at /queues (prototype naming). */
export default function CasesRedirect() {
  const router = useRouter();
  useEffect(() => { router.replace('/queues'); }, [router]);
  return null;
}
