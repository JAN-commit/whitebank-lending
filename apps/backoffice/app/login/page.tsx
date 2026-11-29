'use client';
import { LoginScreen, ROLE_ORDER } from '@whitebank/ui/login-screen';
import { LANDING } from '@/lib/queues';

/** Every role can sign in here. What each role can do is checked by the API, not by this picker. */
export default function LoginPage() {
  return <LoginScreen brand="Lending Ops" roles={ROLE_ORDER} landing={(role) => LANDING[role]} />;
}
