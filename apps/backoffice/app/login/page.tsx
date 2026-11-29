'use client';
import { LoginScreen } from '@whitebank/ui/login-screen';
import { DEMO_ACCOUNTS, DEMO_PASSWORD } from '@/lib/demo-accounts';
import { LANDING } from '@/lib/queues';

/**
 * Every role can sign in here. What each role can do is checked by the API, not by this screen. The demo accounts only
 * fill the form (spec staff-sign-in "Demo accounts fill the form").
 */
export default function LoginPage() {
  return <LoginScreen brand="Lending Ops" landing={(role) => LANDING[role]} demoAccounts={DEMO_ACCOUNTS} demoPassword={DEMO_PASSWORD} />;
}
