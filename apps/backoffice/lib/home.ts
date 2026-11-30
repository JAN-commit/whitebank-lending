/**
 * The Home screen model (spec staff-home, revamp-ui D10): the user's own counts, the next cases to act on and the
 * screens their role can open. Built from the same helpers as the sidebar and queues, so the numbers agree. Pure.
 */
import { screensFor, type ScreenKey } from '@whitebank/ui/can';
import type { Role, User } from '@whitebank/ui/types';
import { stageOptions, type StageOption } from './list-query';
import { myQueue } from './queues';
import type { QueueItem } from './types-list';

export interface HomeTile { key: string; label: string; value: number; href: ScreenKey; tone?: 'warn' | 'bad' }
export interface Shortcut { screen: ScreenKey; label: string }
export interface HomeModel {
  /** False for the restored roles: no case counts, no "Next to act on" and no queue by stage (spec staff-home). */
  caseWork: boolean;
  tiles: HomeTile[]; next: QueueItem[]; more: number; shortcuts: Shortcut[]; limitCentavos: number | null;
  /** The user's own queue counted by stage, each opening Work queues filtered to it (spec staff-home "Queue by stage"). */
  stages: StageOption[];
}

export const NEXT_LIMIT = 5;

const SHORTCUT_LABEL: Record<ScreenKey, string> = {
  '/home': 'Home', '/queues': 'Work queues', '/sla': 'SLA watch', '/applications': 'All applications', '/applications/new': 'New application',
  '/approvals': 'Approvals', '/booking': 'Booking', '/disbursements': 'Disbursements', '/exceptions': 'Booking exceptions', '/simulators': 'Simulated services',
  '/intake': 'Email and file intake', '/committee': 'Credit committee', '/aml': 'AML escalations', '/audit': 'Audit log', '/decisioning': 'Decisioning',
  '/collections': 'Delinquency overview', '/collections/queue': 'Collector queue', '/collections/restructuring': 'Restructuring', '/collections/write-off': 'Write-off and recovery',
  '/reports/funnel': 'Origination funnel', '/reports/turnaround': 'Turnaround and SLA', '/reports/decisions': 'Decision mix', '/reports/portfolio': 'Portfolio quality',
  '/reports/collections': 'Collections performance',
};

/** Roles whose Home shows their case queue (spec staff-home "Next cases to act on" and "Queue by stage"). */
const CASE_ROLES: Role[] = ['BRANCH_OFFICER', 'LOAN_OFFICER', 'APPROVER', 'LOAN_OPS', 'LOAN_OPS_SUPERVISOR'];
export const hasCaseWork = (role: Role) => CASE_ROLES.includes(role);

/** The name of a screen, as the sidebar and the Home shortcuts show it. */
export const screenLabel = (s: ScreenKey) => SHORTCUT_LABEL[s];

const count = (apps: QueueItem[], ...statuses: QueueItem['status'][]) => apps.filter((a) => statuses.includes(a.status)).length;
const breached = (apps: QueueItem[]) => apps.filter((a) => a.sla?.state === 'BREACHED').length;

function tiles(user: User, apps: QueueItem[], mine: QueueItem[]): HomeTile[] {
  switch (user.role) {
    case 'APPROVER': {
      const limit = user.authorityLimitCentavos ?? 0;
      const within = mine.filter((a) => (a.recommendation?.amountCentavos ?? 0) <= limit).length;
      return [
        { key: 'waiting', label: 'Waiting for your approval', value: mine.length, href: '/approvals' },
        { key: 'within', label: 'Within your limit', value: within, href: '/approvals' },
        { key: 'above', label: 'Above your limit', value: mine.length - within, href: '/approvals', tone: mine.length - within > 0 ? 'warn' : undefined },
      ];
    }
    case 'LOAN_OPS':
      return [
        { key: 'prepare', label: 'Bookings to prepare', value: count(apps, 'READY_FOR_BOOKING'), href: '/booking' },
        { key: 'check', label: 'Bookings to check', value: count(apps, 'BOOKING_PENDING_CHECK'), href: '/booking' },
        { key: 'exceptions', label: 'Booking exceptions', value: count(apps, 'BOOKING_FAILED', 'BOOKED'), href: '/exceptions', tone: count(apps, 'BOOKING_FAILED', 'BOOKED') > 0 ? 'bad' : undefined },
      ];
    default:
      return [
        { key: 'queue', label: 'In your queue', value: mine.length, href: '/queues' },
        { key: 'late', label: 'Past SLA', value: breached(mine), href: '/sla', tone: breached(mine) > 0 ? 'bad' : undefined },
      ];
  }
}

/** Oldest deadline first; cases with no timer go last. */
const bySla = (a: QueueItem, b: QueueItem) => (a.sla?.hoursLeft ?? Infinity) - (b.sla?.hoursLeft ?? Infinity);

export function homeModel(user: User, apps: QueueItem[]): HomeModel {
  const caseWork = hasCaseWork(user.role);
  const mine = caseWork ? myQueue(user, apps) : [];
  const sorted = [...mine].sort(bySla);
  return {
    caseWork,
    tiles: caseWork ? tiles(user, apps, mine) : [],
    next: sorted.slice(0, NEXT_LIMIT),
    more: Math.max(0, sorted.length - NEXT_LIMIT),
    shortcuts: screensFor(user.role).filter((s) => s !== '/home').map((screen) => ({ screen, label: SHORTCUT_LABEL[screen] })),
    limitCentavos: user.role === 'APPROVER' ? user.authorityLimitCentavos : null,
    stages: stageOptions(mine),
  };
}

/**
 * Home's one primary action for the role (spec staff-home "Home has one primary action for the role",
 * polish-ui-production D6). Every target is a screen the role can open, so it never offers what the API refuses.
 */
export function primaryActionFor(role: User['role']): Shortcut {
  switch (role) {
    case 'BRANCH_OFFICER':
    case 'LOAN_OFFICER':
      return { screen: '/applications/new', label: 'New application' };
    case 'APPROVER':
      return { screen: '/approvals', label: 'Open approvals' };
    case 'LOAN_OPS':
      return { screen: '/booking', label: 'Open booking' };
    case 'COMPLIANCE':
      return { screen: '/aml', label: 'Open AML escalations' };
    case 'CREDIT_RISK':
    case 'TENANT_ADMIN':
      return { screen: '/decisioning', label: 'Open Decisioning' };
    case 'COLLECTIONS':
      return { screen: '/collections/queue', label: 'Open collector queue' };
  }
}

/**
 * The "Next to act on" list state (spec staff-home "Next cases to act on"): the error first (with a retry on screen),
 * then loading, then "Nothing waiting for you", then the rows.
 */
export function nextListState(apps: QueueItem[] | null, error: unknown, next: QueueItem[]): { loading: boolean; error: unknown; empty: string | false } {
  if (error) return { loading: false, error, empty: false };
  if (!apps) return { loading: true, error: null, empty: false };
  return { loading: false, error: null, empty: next.length === 0 && 'Nothing waiting for you' };
}

// ---------- Home for the restored roles (spec staff-home "Home for the restored roles") ----------

/** What each restored role's Home reads, in the shapes the F6, F8 and F7 endpoints return. */
export interface AmlEscalationRow { status: string }
export interface GovernanceOverview { product: { automationMode: string; killSwitch: boolean }; ruleSets: { version: string; status: string }[] }
export interface CollectionsOverview { asOfDate: string; buckets: { bucket: string; accounts: number; outstandingCentavos: number }[]; lastFeed: unknown | null }
export interface CollectorQueueRow { promise: { promisedDate: string } | null }

export type RestoredHome =
  | { kind: 'compliance'; openEscalations: number }
  | { kind: 'governance'; inReview: string[]; automationMode: string; killSwitch: boolean }
  | { kind: 'collections'; feedLoaded: false; message: string; action: 'Load feed' }
  | { kind: 'collections'; feedLoaded: true; delinquentAccounts: number; buckets: CollectionsOverview['buckets']; promisesDueToday: number };

/** Compliance: open AML escalations, the work only Compliance does. */
export function complianceHome(escalations: AmlEscalationRow[]): RestoredHome {
  return { kind: 'compliance', openEscalations: escalations.filter((e) => e.status === 'OPEN').length };
}

/** Credit risk and tenant admin: rule sets waiting for review and the automation state of the personal loan. */
export function governanceHome(g: GovernanceOverview): RestoredHome {
  return { kind: 'governance', inReview: g.ruleSets.filter((r) => r.status === 'IN_REVIEW').map((r) => r.version), automationMode: g.product.automationMode, killSwitch: g.product.killSwitch };
}

/**
 * Collections: delinquent accounts by bucket and promises due today (the collections date, which follows the demo
 * clock). Before the first feed run there is nothing to work, so Home offers "Load feed".
 */
export function collectionsHome(o: CollectionsOverview, queue: CollectorQueueRow[]): RestoredHome {
  if (!o.lastFeed) return { kind: 'collections', feedLoaded: false, message: 'No delinquent accounts are loaded yet', action: 'Load feed' };
  return {
    kind: 'collections', feedLoaded: true,
    delinquentAccounts: o.buckets.reduce((n, b) => n + b.accounts, 0),
    buckets: o.buckets,
    promisesDueToday: queue.filter((r) => r.promise?.promisedDate === o.asOfDate).length,
  };
}
