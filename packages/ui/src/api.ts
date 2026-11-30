import type { Role, User } from './types';
import { signInRedirect } from './sign-in';

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001/api';
const TOKEN_KEY = 'wb.token';
const USER_KEY = 'wb.user';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public body: Record<string, unknown> & { errors?: { field: string; message: string }[] },
  ) {
    super(message);
  }
}

/** Roles the back office can render. A stored user with any other role (for example one saved before a role was removed) is dropped. */
const KNOWN_ROLES: readonly Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'COMPLIANCE', 'CREDIT_RISK', 'TENANT_ADMIN', 'COLLECTIONS'];

/**
 * The signed-in user from session storage, or null when it is missing, unreadable or holds a role this build does not know.
 * A tab signed in as a loan operations supervisor before that role was removed (merge-loan-ops-roles) would otherwise
 * crash the shell; returning null sends it back to sign-in. The API still re-loads the role from the database.
 */
export function parseStoredUser(raw: string | null): User | null {
  if (!raw) return null;
  try {
    const u = JSON.parse(raw) as User;
    return u && (KNOWN_ROLES as readonly string[]).includes(u.role) ? u : null;
  } catch { return null; }
}

function read(key: string) {
  try { return window.sessionStorage.getItem(key); } catch { return null; }
}

export const session = {
  token: () => read(TOKEN_KEY),
  user: (): User | null => {
    const user = parseStoredUser(read(USER_KEY));
    if (!user && read(USER_KEY)) session.clear(); // stale or unknown role: forget the session so sign-in starts clean
    return user;
  },
  save(token: string, user: User) {
    try { sessionStorage.setItem(TOKEN_KEY, token); sessionStorage.setItem(USER_KEY, JSON.stringify(user)); } catch { /* private mode */ }
  },
  clear() {
    try { sessionStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(USER_KEY); } catch { /* ignore */ }
  },
};

/** The error for a call that never reached the API. The screens and the server-wait gate both use it, so the wording matches. */
export function networkError(): ApiError {
  return new ApiError(0, 'NETWORK', 'Cannot reach the server. Check that the API is running.', {});
}

/** Calls the API. Errors come back as RFC 9457 problem details and are thrown as ApiError. */
export async function api<T>(path: string, opts: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  const token = session.token();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: opts.method ?? 'GET',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...opts.headers },
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw networkError();
  }
  const text = await res.text();
  const body = text ? JSON.parse(text) : {};
  if (!res.ok) {
    if (res.status === 401 && typeof window !== 'undefined' && !path.startsWith('/auth/login')) {
      session.clear();
      // Say the session ended only when one was stored and refused (spec staff-sign-in). No token or user data in the URL.
      window.location.href = signInRedirect(!!token);
    }
    throw new ApiError(res.status, body.code ?? `HTTP_${res.status}`, body.detail ?? res.statusText, body);
  }
  return body as T;
}
