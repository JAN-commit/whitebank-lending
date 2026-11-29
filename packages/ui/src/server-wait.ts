/**
 * Rules for the back office server-wait gate (spec staff-screen-feedback "Wait for the server when the back office
 * opens", change backoffice-api-wake-gate). Pure, so every rule is unit tested in server-wait.spec.ts; the gate
 * component in server-gate.tsx only runs the loop.
 */
import { API_URL } from './api';

/** Pause between two health checks (D3). */
export const CHECK_EVERY_MS = 3000;
/** One check is aborted after this, since a sleeping host can hold a request open while it wakes (D3). */
export const ATTEMPT_TIMEOUT_MS = 8000;
/** After this long with no answer the gate shows "Cannot reach the server" (D3, Andrei: Render wakes in about a minute). */
export const GIVE_UP_AFTER_MS = 90000;
/** Nothing is shown for this long, so a fast answer never flashes "Please wait" (D4). */
export const QUIET_FOR_MS = 600;

export type GateStep = 'ready' | 'retry' | 'give-up';

/** What the gate does after a check. An answer wins over time, so one that lands just after the limit still opens the app. */
export function nextStep(ok: boolean, elapsedMs: number): GateStep {
  if (ok) return 'ready';
  return elapsedMs >= GIVE_UP_AFTER_MS ? 'give-up' : 'retry';
}

/** Only a 2xx means the API is up; a 500 (database down) or any other status means not yet (D2). */
export function isUp(status: number): boolean {
  return status >= 200 && status <= 299;
}

/** The back office root shows the static landing page, which calls no API, so it is never gated (D1a). */
export function needsGate(pathname: string): boolean {
  return pathname !== '/';
}

/** The health check request: public, with no headers, so no session token is ever sent (D2). */
export function healthRequest(): { url: string; init: RequestInit } {
  return { url: `${API_URL}/health`, init: { method: 'GET' } };
}
