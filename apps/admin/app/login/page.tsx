'use client';
import { LoginScreen } from '@whitebank/ui/login-screen';
import { ADMIN_ROLES, BACKOFFICE_URL, landing } from '@/lib/links';

export default function LoginPage() {
  return (
    <LoginScreen
      brand="Lending Admin"
      roles={ADMIN_ROLES}
      landing={landing}
      note={<p className="muted" style={{ margin: '0 0 12px' }}>Admin console: simulated service toggles (outage and timeout). Case work is in the <a href={`${BACKOFFICE_URL}/login`}>back office</a>.</p>}
    />
  );
}
