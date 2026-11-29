'use client';
import { LoginScreen } from '@whitebank/ui/login-screen';
import { landing } from '@/lib/links';

export default function LoginPage() {
  return <LoginScreen brand="Lending Admin" landing={landing} />;
}
