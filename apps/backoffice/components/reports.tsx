'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@whitebank/ui/api';
import { dateTime } from '@whitebank/ui/format';
import { Icon } from '@whitebank/ui/icons';
import type { NotAvailable } from '@whitebank/ui/types';
import { Banner, Card, ErrorState, PageHeader, Skeleton } from '@whitebank/ui/ui';
import { Shell } from '@/components/Shell';

/** Loads one report from `GET /reports/:name`. The API checks the role (403 for roles outside PRD 4.1). */
export function useReport<T>(name: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  useEffect(() => { api<T>(`/reports/${name}`).then(setData).catch(setError); }, [name]);
  const reload = useCallback(() => { setError(null); api<T>(`/reports/${name}`).then(setData).catch(setError); }, [name]);
  return { data, error, reload };
}

/**
 * Page frame shared by the five reports (spec reporting "Reports screens content"): header, as-of time, a plain error
 * message with a retry (the not-allowed message from the API for a role outside the report roles), loading state.
 */
export function ReportPage({ title, desc, asOf, error, onRetry, loading, children }: {
  title: string; desc: string; asOf?: string; error: unknown; onRetry: () => void; loading: boolean; children: React.ReactNode;
}) {
  return (
    <Shell crumbs={[{ label: 'Reports' }, { label: title }]}>
      <PageHeader icon={<Icon.list />} title={title} desc={<>{desc}{asOf && <><br /><small className="muted">Computed live from the case data at {dateTime(asOf)}. View only.</small></>}</>} />
      {error ? <Card><ErrorState error={error} onRetry={onRetry} /></Card> : loading ? <Card><Skeleton rows={5} label="Loading the report" /></Card> : children}
    </Shell>
  );
}

/** A metric this build cannot compute honestly: name it and say why, never show a made-up number. */
export function NotAvailableNote({ label, na }: { label: string; na: NotAvailable }) {
  return <div className="mb-2"><Banner tone="info" title={`${label}: not available in this build.`}>{na.reason}</Banner></div>;
}

/** One-line definition under a table, so the reader knows exactly what a number counts. */
export const Definition = ({ children }: { children: React.ReactNode }) => <p className="muted text-[12px] mt-2 mb-4">{children}</p>;
