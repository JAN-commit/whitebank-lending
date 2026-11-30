'use client';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { APP_VERSION } from '@whitebank/shared';
import { BankScene } from './bank-scene';
import { useZodForm } from './form';
import { Mark } from './icons';
import { signInSchema, type SignInValues } from './schemas/sign-in';
import { useSession } from './session';
import { ROLE_LABEL } from './format';
import { reasonMessage, signInMessage } from './sign-in';
import type { Role } from './types';
import { Button, Field, Input, ThemeToggle, ViewDialog } from './ui';

/** A seeded staff user offered as a one-click fill on the sign-in screen. `note` says what the account is there to show. */
export interface DemoAccount { name: string; role: Role; email: string; note?: string }

/** Demo accounts are grouped under their role, in the order a loan moves through the roles. */
const DEMO_ROLE_ORDER: Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'];

/**
 * "Demo accounts" button and its dialog (spec staff-sign-in "Demo accounts fill the form"): accounts grouped under
 * their role; a pick closes the dialog and hands the account to `onPick`, which fills the form. Never signs in.
 */
function DemoAccounts({ accounts = [], password, onPick }: { accounts?: DemoAccount[]; password?: string; onPick: (email: string, password: string) => void }) {
  const [open, setOpen] = useState(false);
  if (!accounts.length || !password) return null;
  const roles = DEMO_ROLE_ORDER.filter((r) => accounts.some((a) => a.role === r));
  const pick = (a: DemoAccount) => { setOpen(false); onPick(a.email, password); };
  return (
    <>
      <Button variant="secondary" className="demo-open mt-3 w-full" aria-haspopup="dialog" onClick={() => setOpen(true)}>Demo accounts</Button>
      <ViewDialog open={open} title="Demo accounts" onClose={() => setOpen(false)}>
        <p className="muted mt-0 mb-3 text-[13px]">Synthetic users with the test password {password}. Pick one to fill the form, then press Sign in.</p>
        {roles.map((r) => (
          <section key={r} className="demo-role" aria-labelledby={`demo-role-${r}`}>
            <p id={`demo-role-${r}`} className="demo-role-t">{ROLE_LABEL[r]}</p>
            <div className="demo-accts-grid">
              {accounts.filter((a) => a.role === r).map((a) => (
                <Button key={a.email} variant="secondary" size="sm" className="demo-acct h-auto flex-col items-start justify-center text-left whitespace-normal" aria-label={`Fill sign-in as ${a.name}, ${ROLE_LABEL[a.role]}`} onClick={() => pick(a)}>
                  <b>{a.name}</b>
                  {a.note && <small>{a.note}</small>}
                </Button>
              ))}
            </div>
          </section>
        ))}
      </ViewDialog>
    </>
  );
}

/**
 * Staff sign-in used by the back office (spec staff-sign-in). Email and password checked with Zod
 * before sending; one generic message for bad credentials; rate-limit and session-timeout messages; redirect by role.
 * Optional demo accounts (spec staff-sign-in "Demo accounts fill the form"): a "Demo accounts" button opens a dialog;
 * picking an account fills the email and the shared test password and never submits, so sign-in still goes through the same form, rate limit and messages. The list is
 * passed in by the app; the API has no public staff list. No auth logic lives here: the API checks everything.
 * Layout: the form on the left and an illustrated bank front on the right (hidden under 900 px).
 */
export function LoginScreen({ brand, landing, demoAccounts, demoPassword }: {
  brand: string;
  landing: (role: Role) => string;
  demoAccounts?: DemoAccount[];
  demoPassword?: string;
}) {
  const { login } = useSession();
  const router = useRouter();
  const form = useZodForm(signInSchema, { defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;
  const [failure, setFailure] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);
  // Read after mount: the query string is not known during server render.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of ?reason= after hydration
  useEffect(() => { setReason(reasonMessage(new URLSearchParams(window.location.search).get('reason'))); }, []);

  /** Fill only: the user still presses Sign in. */
  const fillDemo = (email: string, password: string) => {
    setFailure(null);
    form.setValue('email', email, { shouldValidate: true });
    form.setValue('password', password, { shouldValidate: true });
    // After the dialog has closed and handed focus back, move it to Sign in.
    setTimeout(() => submitRef.current?.focus(), 0);
  };

  const submit = form.handleSubmit(async (v: SignInValues) => {
    setFailure(null);
    try {
      const user = await login(v.email.trim(), v.password);
      const to = landing(user.role);
      if (/^https?:\/\//.test(to)) window.location.assign(to); else router.replace(to);
    } catch (e) {
      setFailure(signInMessage(e));
    }
  });

  return (
    <div className="auth-page">
      <header className="auth-top">
        <a href="/" className="auth-top-brand" aria-label="WhiteBank home"><span className="mk" aria-hidden="true"><Mark /></span>WhiteBank<small>{brand}</small></a>
        <div className="auth-top-r">
          <ThemeToggle />
          <a href="/" className="auth-top-link" aria-label="Back to home"><span aria-hidden="true">←</span> <span className="lnk-t">Back to home</span></a>
        </div>
      </header>
      <main className="auth-split">
        <section className="auth-main">
          <div className="auth-form">
            <h1>Sign in to {brand}</h1>
            <p className="muted mt-0 mb-7">Use your WhiteBank work email.</p>
            {reason && !failure && <div className="trig info mb-3.5" role="status"><div>{reason}</div></div>}
            {failure && <div className="trig bad mb-3.5" role="alert"><div>{failure}</div></div>}
            <form onSubmit={submit} noValidate>
              <Field label="Email" error={errors.email?.message}>
                <Input type="email" autoComplete="username" inputMode="email" autoFocus placeholder="name@whitebank.test" aria-invalid={!!errors.email || undefined} {...form.register('email')} />
              </Field>
              <Field label="Password" error={errors.password?.message}>
                <span className="pw">
                  <Input type={showPw ? 'text' : 'password'} aria-label="Password" autoComplete="current-password" aria-invalid={!!errors.password || undefined} {...form.register('password')} />
                  <Button type="button" variant="ghost" size="sm" className="pw-t h-8 w-8 p-0" aria-pressed={showPw} aria-label={showPw ? 'Hide password' : 'Show password'} onClick={() => setShowPw((x) => !x)}>
                    {showPw ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                  </Button>
                </span>
              </Field>
              <Button ref={submitRef} type="submit" disabled={isSubmitting} aria-busy={isSubmitting || undefined} className="auth-submit mt-2 w-full">{isSubmitting ? 'Signing in...' : 'Sign in'}</Button>
            </form>
            <DemoAccounts accounts={demoAccounts} password={demoPassword} onPick={fillDemo} />
            <p className="auth-notice"><LockKeyhole aria-hidden="true" className="size-4" />WhiteBank will never ask for your password by email, text or phone call.</p>
            <p className="auth-ver"><span className="wb-ver" title={`Version ${APP_VERSION}`} aria-label={`Version ${APP_VERSION}`}>v{APP_VERSION}</span></p>
          </div>
        </section>
        <aside className="auth-side" aria-hidden="true">
          <BankScene />
          <p className="auth-side-cap">Personal loans, from application to disbursement.</p>
        </aside>
      </main>
    </div>
  );
}
