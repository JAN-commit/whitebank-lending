'use client';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { networkError } from './api';
import { ATTEMPT_TIMEOUT_MS, CHECK_EVERY_MS, QUIET_FOR_MS, healthRequest, isUp, needsGate, nextStep } from './server-wait';
import { ErrorState } from './ui';

/** Same error the screens show when a call cannot reach the API, so the title and the retry button match (D5). */
const UNREACHABLE = networkError();

type Phase = 'quiet' | 'waiting' | 'ready' | 'gave-up';

/**
 * Holds back the back office screens until the API answers its health check (spec staff-screen-feedback "Wait for the
 * server when the back office opens"). The root (landing page) is let through at once (D1a). Once the API has
 * answered, the gate stays open for the page's life; a drop mid-use is left to each screen's own error state.
 */
export function ServerGate({ children }: { children: React.ReactNode }) {
  const gated = needsGate(usePathname() ?? '/');
  const [phase, setPhase] = useState<Phase>('quiet');
  const [run, setRun] = useState(0);
  const ready = phase === 'ready';

  useEffect(() => {
    if (!gated || ready) return;
    let stopped = false;
    let next: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;
    const started = Date.now();
    const quiet = setTimeout(() => setPhase((p) => (p === 'quiet' ? 'waiting' : p)), QUIET_FOR_MS);
    const check = async () => {
      ctrl = new AbortController();
      const abort = setTimeout(() => ctrl?.abort(), ATTEMPT_TIMEOUT_MS);
      let ok = false;
      try {
        const { url, init } = healthRequest();
        ok = isUp((await fetch(url, { ...init, signal: ctrl.signal })).status);
      } catch {
        ok = false; // network error, refused connection or our own timeout: not up yet
      } finally {
        clearTimeout(abort);
      }
      if (stopped) return;
      const step = nextStep(ok, Date.now() - started);
      if (step === 'ready') setPhase('ready');
      else if (step === 'give-up') setPhase('gave-up');
      else next = setTimeout(check, CHECK_EVERY_MS);
    };
    void check();
    return () => {
      stopped = true;
      clearTimeout(quiet);
      clearTimeout(next);
      ctrl?.abort();
    };
  }, [gated, ready, run]);

  if (!gated || ready) return <>{children}</>;
  if (phase === 'gave-up') {
    return (
      <main className="grid min-h-screen place-items-center">
        <ErrorState error={UNREACHABLE} onRetry={() => { setPhase('waiting'); setRun((r) => r + 1); }} />
      </main>
    );
  }
  // The live region is rendered empty during the quiet moment, so screen readers announce the message when it appears.
  return (
    <main className="grid min-h-screen place-items-center">
      <div className="state" role="status" aria-live="polite">
        {phase === 'waiting' && <p>Please wait, connecting to the server...</p>}
      </div>
    </main>
  );
}
