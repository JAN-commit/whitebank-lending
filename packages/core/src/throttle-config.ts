/**
 * Rate-limit settings from the environment (spec api-rate-limiting, design D2 and D7).
 * Defaults were chosen by John on 28 Nov 2026: 300 requests and 10 sign-ins per 60 s window, no trusted proxy.
 * Read per call, not at import time, so each e2e suite can set its own values before it builds the app (design D4).
 */
export interface ThrottleConfig {
  ttlMs: number;
  limit: number;
  loginLimit: number;
  /** Number of proxy hops Express may trust for the client address. 0 = ignore X-Forwarded-For. */
  trustProxy: number;
}

export const THROTTLE_DEFAULTS: ThrottleConfig = { ttlMs: 60_000, limit: 300, loginLimit: 10, trustProxy: 0 };

/** A whole number >= min, or the fallback when the value is missing or not a number. */
function intOr(raw: string | undefined, fallback: number, min: number): number {
  if (raw === undefined || raw.trim() === '') return fallback;
  const n = Number(raw);
  return Number.isInteger(n) && n >= min ? n : fallback;
}

export function throttleConfig(env: Record<string, string | undefined> = process.env): ThrottleConfig {
  return {
    ttlMs: intOr(env.THROTTLE_TTL_MS, THROTTLE_DEFAULTS.ttlMs, 1),
    limit: intOr(env.THROTTLE_LIMIT, THROTTLE_DEFAULTS.limit, 1),
    loginLimit: intOr(env.THROTTLE_LOGIN_LIMIT, THROTTLE_DEFAULTS.loginLimit, 1),
    trustProxy: intOr(env.TRUST_PROXY, THROTTLE_DEFAULTS.trustProxy, 0),
  };
}
