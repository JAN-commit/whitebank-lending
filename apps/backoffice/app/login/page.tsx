'use client';
import { LoginScreen } from '@whitebank/ui/login-screen';
import { LANDING } from '@/lib/queues';

/** Every role can sign in here. What each role can do is checked by the API, not by this screen. */
export default function LoginPage() {
  return <LoginScreen brand="Lending Ops" landing={(role) => LANDING[role]} />;
}
