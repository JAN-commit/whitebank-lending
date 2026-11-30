import { canOpen, type ScreenKey } from '@whitebank/ui/can';
import type { Role } from '@whitebank/ui/types';

/**
 * Sidebar per role, as plain data so it can be unit tested (lib/nav.test.ts). Shell.tsx turns it into links with icons.
 * Taken from the prototype's navigation (only the screens in this release). Hiding a link is cosmetic: the API checks
 * every role again.
 */
export type IconKey = 'home' | 'inbox' | 'clock' | 'list' | 'plus' | 'check' | 'upload' | 'book' | 'send' | 'alert' | 'users' | 'sliders' | 'shield' | 'bank' | 'plug' | 'doc' | 'phone' | 'refresh' | 'archive' | 'down';
export type CountKey = 'queues' | 'approvals' | 'booking' | 'exceptions';
export type NavItemDef = { href: string; label: string; icon: IconKey; count?: CountKey };
export type NavGroupDef = { group: string; items: NavItemDef[] };

const HOME: NavItemDef = { href: '/home', label: 'Home', icon: 'home' };
const QUEUES: NavItemDef = { href: '/queues', label: 'Work queues', icon: 'inbox', count: 'queues' };
const SLA: NavItemDef = { href: '/sla', label: 'SLA watch', icon: 'clock' };
const ALL_APPS: NavItemDef = { href: '/applications', label: 'All applications', icon: 'doc' };
const CAPTURE: NavGroupDef = { group: 'Applications', items: [ALL_APPS, { href: '/applications/new', label: 'New application', icon: 'plus' }, { href: '/intake', label: 'Intake', icon: 'upload' }] };

/** F6: AML escalations and the audit log, for compliance only (spec compliance-escalation "Compliance screens"). */
const COMPLIANCE_GROUP: NavGroupDef = { group: 'Compliance', items: [
  { href: '/aml', label: 'AML escalations', icon: 'shield' },
  { href: '/audit', label: 'Audit log', icon: 'list' },
] };
/** F8: rule sets, harness, automation and kill switch (design D6: an Administration group in the back office). */
const ADMINISTRATION: NavGroupDef = { group: 'Administration', items: [{ href: '/decisioning', label: 'Decisioning', icon: 'sliders' }] };

const LOAN_OPS_NAV: NavGroupDef[] = [
  { group: 'My work', items: [HOME, QUEUES, SLA] },
  { group: 'Closing and booking', items: [
    { href: '/booking', label: 'Booking', icon: 'book', count: 'booking' },
    { href: '/disbursements', label: 'Disbursements', icon: 'send' },
    { href: '/exceptions', label: 'Booking exceptions', icon: 'alert', count: 'exceptions' },
  ] },
];

const BASE: Record<Role, NavGroupDef[]> = {
  BRANCH_OFFICER: [{ group: 'My work', items: [HOME, QUEUES, SLA] }, CAPTURE],
  LOAN_OFFICER: [{ group: 'My work', items: [HOME, QUEUES, SLA] }, CAPTURE],
  APPROVER: [{ group: 'My work', items: [HOME, QUEUES, SLA, { href: '/approvals', label: 'Approvals', icon: 'check', count: 'approvals' }, { href: '/committee', label: 'Committee', icon: 'users' }] }, { group: 'Applications', items: [ALL_APPS] }],
  LOAN_OPS: LOAN_OPS_NAV,
  // Restored roles (restore-full-scope): Home only until their screens land (task 9.3 builds their sidebar).
  COMPLIANCE: [{ group: 'My work', items: [HOME] }, COMPLIANCE_GROUP, ADMINISTRATION],
  CREDIT_RISK: [{ group: 'My work', items: [HOME] }, ADMINISTRATION],
  TENANT_ADMIN: [{ group: 'My work', items: [HOME] }, ADMINISTRATION],
  COLLECTIONS: [{ group: 'My work', items: [HOME] }],
};

/** The simulator toggles, a back office screen (PRD 5.1), shown to every role at the end of the sidebar. */
const INTEGRATIONS: NavGroupDef = { group: 'Integrations', items: [{ href: '/simulators', label: 'Simulated services', icon: 'plug' }] };

/** The full sidebar for a role, ending with the simulator toggles for every role. */
export function navFor(role: Role): NavGroupDef[] {
  // Every link also passes the shared screen rule (spec permission-aware-actions), so a link a role cannot use is never shown.
  return [...BASE[role], INTEGRATIONS]
    .map((g) => ({ ...g, items: g.items.filter((i) => canOpen(role, i.href as ScreenKey)) }))
    .filter((g) => g.items.length > 0);
}

