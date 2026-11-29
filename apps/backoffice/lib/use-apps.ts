'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@whitebank/ui/api';
import type { QueueItem } from './types-list';

/**
 * The case list, shared by the sidebar counts and the list screens. Concurrent callers share one request, and a
 * reload from any screen updates every mounted user of the hook (so sidebar badges follow actions).
 */
let inflight: Promise<QueueItem[]> | null = null;
const listeners = new Set<(apps: QueueItem[]) => void>();

function load(force = false) {
  if (force) inflight = null;
  if (!inflight) {
    inflight = api<QueueItem[]>('/applications');
    const p = inflight;
    p.then((apps) => listeners.forEach((l) => l(apps))).catch(() => {}).finally(() => setTimeout(() => { if (inflight === p) inflight = null; }, 500));
  }
  return inflight;
}

export function useApps() {
  const [apps, setApps] = useState<QueueItem[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => {
    listeners.add(setApps);
    load().then(setApps).catch(setError);
    return () => { listeners.delete(setApps); };
  }, []);
  const reload = useCallback(() => { load(true).catch(setError); }, []);
  return { apps, error, reload };
}

/** Refresh the shared list after an action elsewhere (e.g. on the case screen), so sidebar counts update. */
export const refreshApps = () => { load(true).catch(() => {}); };
