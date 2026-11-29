'use client';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BankScene } from './bank-scene';
import { useZodForm } from './form';
import { Mark } from './icons';
import { signInSchema, type SignInValues } from './schemas/sign-in';
import { useSession } from './session';
import { reasonMessage, signInMessage } from './sign-in';
import type { Role } from './types';
import { Button, Field, Input, ThemeToggle } from './ui';

/**
 * Staff sign-in shared by the back office and admin console (spec staff-sign-in). Email and password checked with Zod
 * before sending; one generic message for bad credentials; rate-limit and session-timeout messages; redirect by role.
 * No demo user shortcut (spec staff-sign-in "No demo user shortcut"): staff type their email and password. No auth
 * logic lives here: the API checks everything.
 * Layout: the form on the left and an illustrated bank front on the right (hidden under 900 px).
 */
export function LoginScreen({ brand, landing }: { brand: string; landing: (role: Role) => string }) {
  const { login } = useSession();
  const router = useRouter();
  const form = useZodForm(signInSchema, { defaultValues: { email: '', password: '' } });
  const { errors, isSubmitting } = form.formState;
  const [failure, setFailure] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [showPw, setShowPw] = useState(false);
  // Read after mount: the query string is not known during server render.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time read of ?reason= after hydration
  useEffect(() => { setReason(reasonMessage(new URLSearchParams(window.location.search).get('reason'))); }, []);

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
              <Button type="submit" disabled={isSubmitting} aria-busy={isSubmitting || undefined} className="auth-submit mt-2 w-full">{isSubmitting ? 'Signing in...' : 'Sign in'}</Button>
            </form>
            <p className="auth-notice"><LockKeyhole aria-hidden="true" className="size-4" />WhiteBank will never ask for your password by email, text or phone call.</p>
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
