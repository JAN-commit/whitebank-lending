'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from './api';
import { ROLE_LABEL, php } from './format';
import { Mark } from './icons';
import { useSession } from './session';
import type { Role, User } from './types';
import { Button, ErrorBanner, initials } from './ui';

const DEMO_PASSWORD = 'demo1234'; // seeded test-only credential, documented in README
export const ROLE_ORDER: Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'];
const ROLE_BLURB: Record<Role, string> = {
  BRANCH_OFFICER: 'Captures walk-in applications and submits them',
  LOAN_OFFICER: 'Captures applications, reviews referrals, recommends',
  APPROVER: 'Approves or declines recommended cases within an authority limit',
  LOAN_OPS: 'Prepares bookings and works booking exceptions; a supervisor confirms',
  LOAN_OPS_SUPERVISOR: 'Prepares bookings and confirms (checks) each booking, which books and disburses',
};

/**
 * Demo sign-in picker shared by the staff apps. `roles` limits which seeded users this app offers; `landing` says where
 * each role goes after sign-in. Showing fewer roles is cosmetic: the API checks the role on every call.
 */
export function LoginScreen({ brand, roles = ROLE_ORDER, landing, note }: { brand: string; roles?: Role[]; landing: (role: Role) => string; note?: React.ReactNode }) {
  const { login } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => { api<User[]>('/auth/demo-users').then(setUsers).catch(setError); }, []);

  const signIn = async (u: User) => {
    setBusy(u.id);
    setError(null);
    try {
      const signedIn = await login(u.email, DEMO_PASSWORD);
      const to = landing(signedIn.role);
      if (/^https?:\/\//.test(to)) window.location.assign(to); else router.replace(to);
    } catch (e) { setError(e); setBusy(null); }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: 'minmax(0,1fr)', gridTemplateRows: 'auto 1fr', background: 'var(--page)' }}>
      <div style={{ background: 'var(--ink-800)', color: '#fff', padding: '18px 24px', display: 'flex', alignItems: 'center', gap: 11 }}>
        <div className="wb-brand" style={{ padding: 0 }}><Mark /><div><b>{brand}</b><small>Whitebank Lending</small></div></div>
      </div>
      <main style={{ maxWidth: 880, width: '100%', margin: '0 auto', padding: '28px 16px 60px' }}>
        <h1 style={{ font: '800 26px/1.15 var(--font-display)', letterSpacing: '-.02em' }}>Sign in</h1>
        <p className="muted" style={{ margin: '4px 0 16px' }}>Demo access. Choose a seeded staff user to sign in with that role. All people and data are synthetic.</p>
        {note}
        <ErrorBanner error={error} />
        <div className="stack" style={{ marginTop: 12 }}>
          {roles.map((role) => (
            <section key={role} className="card">
              <div className="hd"><h3>{ROLE_LABEL[role]}</h3><span className="tag">{ROLE_BLURB[role]}</span></div>
              <div className="bd" style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))' }}>
                {users.filter((u) => u.role === role).map((u) => (
                  <Button key={u.id} variant="secondary" onClick={() => signIn(u)} disabled={!!busy} className="justify-start gap-2.5 p-2.5 text-left">
                    <span className="wb-av">{initials(u.name)}</span>
                    <span style={{ display: 'block', minWidth: 0 }}>
                      <span style={{ display: 'block' }}>{busy === u.id ? 'Signing in...' : u.name}</span>
                      <small className="muted" style={{ display: 'block', fontWeight: 500 }}>{u.authorityLimitCentavos !== null ? `Approval limit ${php(u.authorityLimitCentavos)}` : u.email}</small>
                    </span>
                  </Button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
