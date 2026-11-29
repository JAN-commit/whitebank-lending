'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { readListQuery, writeListQuery, type ListQuery } from './list-query';
import { useCaseSearch } from './use-apps';

/** Pause after the last keystroke before the search runs (design D13). */
export const SEARCH_DELAY_MS = 300;

/**
 * Search box, stage filter, tab and page of a list screen, kept in the address so a link or Back reopens the same view
 * (spec case-list-search, table-paging D3 and D5). A new search, stage or tab starts again at page 1. The box updates at once; the address, and so the API search, follow after a short pause.
 * Needs a Suspense boundary above it (useSearchParams); the shared AppShell provides one around every page.
 */
export function useListView() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const query = readListQuery(params);
  const [text, setText] = useState(query.q);
  // The search this hook last wrote to the address. Any other change (Back, a link) is shown in the box; this one is
  // not, so typing that continued after the pause is never overwritten. Adjusted during render, not in an effect.
  const [written, setWritten] = useState(query.q);
  const [shownQ, setShownQ] = useState(query.q);
  if (shownQ !== query.q) {
    setShownQ(query.q);
    if (query.q !== written) { setText(query.q); setWritten(query.q); }
  }

  const go = (next: Partial<ListQuery>) => {
    if (next.q !== undefined) setWritten(next.q.trim());
    const qs = writeListQuery(params, next);
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  // Typing: move the text to the address once the user pauses.
  useEffect(() => {
    if (text.trim() === query.q) return;
    const t = setTimeout(() => {
      setWritten(text.trim());
      const qs = writeListQuery(params, { q: text });
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(t);
  }, [text, query.q, params, pathname, router]);

  const list = useCaseSearch(query.q);
  return {
    ...list,
    query,
    text,
    setText,
    setStage: (stage: string | null) => go({ stage }),
    /** The tab to show; null for the screen's default, which keeps it out of the address. */
    setTab: (tab: string | null) => go({ tab }),
    setPage: (page: number) => go({ page }),
    clear: () => { setText(''); go({ q: '', stage: null }); },
  };
}

export type ListView = ReturnType<typeof useListView>;
