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
  const reload = useCallback(() => { setError(null); load(true).then(setApps).catch(setError); }, []);
  return { apps, error, reload };
}

/**
 * The list a screen shows (spec case-list-search, revamp-ui D13). With no search it is the shared list, so the sidebar
 * counts and the screen agree; with `q` it is `GET /applications?q=`, for this screen only. A late answer to an older
 * search is dropped, so the list always matches the text in the box.
 */
export function useCaseSearch(q: string) {
  const shared = useApps();
  const [found, setFound] = useState<{ q: string; apps: QueueItem[] } | null>(null);
  const [error, setError] = useState<{ q: string; error: unknown } | null>(null);
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!q) return;
    let live = true;
    api<QueueItem[]>(`/applications?q=${encodeURIComponent(q)}`)
      .then((apps) => { if (live) { setFound({ q, apps }); setError(null); } })
      .catch((e) => { if (live) setError({ q, error: e }); });
    return () => { live = false; };
  }, [q, nonce]);
  const reload = useCallback(() => { setError(null); setFound(null); setNonce((n) => n + 1); }, []);
  if (!q) return { ...shared, searching: false };
  return {
    apps: found?.q === q ? found.apps : null,
    error: error?.q === q ? error.error : null,
    reload,
    searching: found?.q !== q && error?.q !== q,
  };
}

/** Refresh the shared list after an action elsewhere (e.g. on the case screen), so sidebar counts update. */
export const refreshApps = () => { load(true).catch(() => {}); };
