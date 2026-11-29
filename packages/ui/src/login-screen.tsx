'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Mark } from './icons';
import { useSession } from './session';
import type { Role } from './types';
import { Button, ErrorBanner, Field, Input } from './ui';

export const ROLE_ORDER: Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'];

/**
 * Staff sign-in with email and password, shared by the staff apps. `landing` says where each role goes after sign-in.
 * `roles` is kept for the callers' signature only: the API checks the role on every call, the screen lists no users.
 */
export function LoginScreen({ brand, landing, note }: { brand: string; roles?: Role[]; landing: (role: Role) => string; note?: React.ReactNode }) {
  const { login } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const signIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(email.trim(), password);
      const to = landing(signedIn.role);
      if (/^https?:\/\//.test(to)) window.location.assign(to); else router.replace(to);
    } catch (err) { setError(err); setBusy(false); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gridTemplateRows: 'auto 1fr', background: 'var(--page)' }}>
      <div style={{ background: 'var(--ink-800)', color: '#fff', padding: '18px 24px', display: 'flex', alignItems: 'center', gap: 11 }}>
        <div className="wb-brand" style={{ padding: 0 }}><Mark /><div><b>{brand}</b><small>Whitebank Lending</small></div></div>
      </div>
      <main style={{ maxWidth: 420, width: '100%', margin: '0 auto', padding: '28px 16px 60px' }}>
        <h1 style={{ font: '800 26px/1.15 var(--font-display)', letterSpacing: '-.02em' }}>Sign in</h1>
        <p className="muted" style={{ margin: '4px 0 16px' }}>Sign in with your staff email and password.</p>
        {note}
        <ErrorBanner error={error} />
        <form className="stack" style={{ marginTop: 12 }} onSubmit={signIn} noValidate>
          <Field label="Email" required><Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Password" required><Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
          <Button type="submit" disabled={busy || !email.trim() || !password}>{busy ? 'Signing in...' : 'Sign in'}</Button>
        </form>
      </main>
    </div>
  );
}
