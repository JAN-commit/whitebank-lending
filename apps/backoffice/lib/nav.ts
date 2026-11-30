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
const INTAKE: NavItemDef = { href: '/intake', label: 'Email and file intake', icon: 'upload' };
const CAPTURE: NavGroupDef = { group: 'Applications', items: [ALL_APPS, { href: '/applications/new', label: 'New application', icon: 'plus' }, INTAKE] };
const COMMITTEE: NavItemDef = { href: '/committee', label: 'Credit committee', icon: 'users' };
const RESTRUCTURING: NavItemDef = { href: '/collections/restructuring', label: 'Restructuring', icon: 'refresh' };
const WRITE_OFF: NavItemDef = { href: '/collections/write-off', label: 'Write-off and recovery', icon: 'archive' };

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
  APPROVER: [
    { group: 'My work', items: [HOME, QUEUES, SLA, { href: '/approvals', label: 'Approvals', icon: 'check', count: 'approvals' }, COMMITTEE] },
    { group: 'Applications', items: [ALL_APPS] },
    { group: 'Collections', items: [RESTRUCTURING, WRITE_OFF] },
  ],
  LOAN_OPS: LOAN_OPS_NAV,
  // Restored roles (restore-full-scope): their own work, no case work screens (spec permission-aware-actions).
  COMPLIANCE: [
    { group: 'My work', items: [HOME] },
    { group: 'Applications', items: [ALL_APPS] }, // read only
    { group: 'Compliance', items: [{ href: '/aml', label: 'AML escalations', icon: 'shield' }, { href: '/audit', label: 'Audit log', icon: 'list' }] },
  ],
  CREDIT_RISK: [{ group: 'My work', items: [HOME] }],
  TENANT_ADMIN: [{ group: 'My work', items: [HOME] }],
  COLLECTIONS: [
    { group: 'My work', items: [HOME] },
    { group: 'Collections', items: [{ href: '/collections', label: 'Delinquency overview', icon: 'down' }, { href: '/collections/queue', label: 'Collector queue', icon: 'phone' }, RESTRUCTURING, WRITE_OFF] },
  ],
};

/** PRD 4.1 management reports (spec reporting), shown to the six report roles through the screen rule. */
export const REPORTS: NavGroupDef = {
  group: 'Reports',
  items: [
    { href: '/reports/funnel', label: 'Origination funnel', icon: 'down' },
    { href: '/reports/turnaround', label: 'Turnaround and SLA', icon: 'clock' },
    { href: '/reports/decisions', label: 'Decision mix', icon: 'sliders' },
    { href: '/reports/portfolio', label: 'Portfolio quality', icon: 'bank' },
    { href: '/reports/collections', label: 'Collections performance', icon: 'phone' },
  ],
};

/** Rule sets and automation (spec rule-governance, design D6): credit risk, tenant admin, compliance (read only). */
const ADMINISTRATION: NavGroupDef = { group: 'Administration', items: [{ href: '/decisioning', label: 'Decisioning', icon: 'sliders' }] };

/** The simulator toggles, a back office screen (PRD 5.1), shown to every role at the end of the sidebar. */
const INTEGRATIONS: NavGroupDef = { group: 'Integrations', items: [{ href: '/simulators', label: 'Simulated services', icon: 'plug' }] };

/**
 * The full sidebar for a role: its work groups, then Reports, Administration and, for every role, Integrations. Every link also passes
 * the shared screen rule (spec permission-aware-actions), so a group or link a role cannot use is never shown.
 */
export function navFor(role: Role): NavGroupDef[] {
  return [...BASE[role], REPORTS, ADMINISTRATION, INTEGRATIONS]
    .map((g) => ({ ...g, items: g.items.filter((i) => canOpen(role, i.href as ScreenKey)) }))
    .filter((g) => g.items.length > 0);
}
