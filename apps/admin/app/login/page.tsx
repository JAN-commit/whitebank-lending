'use client';
import { LoginScreen } from '@whitebank/ui/login-screen';
import { BACKOFFICE_URL, landing } from '@/lib/links';

export default function LoginPage() {
  return (
    <LoginScreen
      brand="Lending Admin"
      landing={landing}
      note={<p className="muted mt-0 mb-3">Admin console: simulated service toggles (outage and timeout). Case work is in the <a href={`${BACKOFFICE_URL}/login`}>back office</a>.</p>}
    />
  );
}
