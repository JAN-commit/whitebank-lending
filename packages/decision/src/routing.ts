import { Automation, DecisionResult, Outcome, RoutedStatus, Routing } from './types';

const NATURAL: Record<Outcome, RoutedStatus> = { APPROVE: 'APPROVED', REFER: 'REFERRED', DECLINE: 'DECLINED', PENDING_MANUAL_REVIEW: 'PENDING_MANUAL_REVIEW' };
/** The engine's outcome in plain words, for the routing reason (no raw codes in user-facing text). */
const SAID: Record<Outcome, string> = { APPROVE: 'approval', REFER: 'referral', DECLINE: 'decline', PENDING_MANUAL_REVIEW: 'manual review' };

/**
 * Where a decision sends the case (PRD 7.5, F8). Pure and deterministic; stored with the decision record so replay can
 * check it. Policy knockouts always decline and a service outage always waits for manual review; every other case goes
 * to a person when the kill switch is on or automation is not LIVE, and the engine's outcome is kept as the
 * recommendation in the reason.
 */
export function routeDecision(result: Pick<DecisionResult, 'outcome' | 'reasons'>, a: Automation): Routing {
  const knockout = result.outcome === 'DECLINE' && result.reasons.some((r) => r.code.startsWith('KO_'));
  const base = { mode: a.mode, killSwitch: a.killSwitch };
  if (knockout || result.outcome === 'PENDING_MANUAL_REVIEW') return { ...base, status: NATURAL[result.outcome], reason: null };
  const said = SAID[result.outcome];
  if (a.killSwitch) return { ...base, status: 'REFERRED', reason: `Kill switch on: every case goes to a person (engine recommends ${said})` };
  if (a.mode !== 'LIVE') return { ...base, status: 'REFERRED', reason: `Automation ${a.mode === 'SHADOW' ? 'in shadow mode' : 'off'}: engine recommends ${said}` };
  return { ...base, status: NATURAL[result.outcome], reason: null };
}

/** The outcome actually applied to the case after routing (for the `DECISION_<OUTCOME>` case activity). */
export const ROUTED_OUTCOME: Record<RoutedStatus, Outcome> = { APPROVED: 'APPROVE', REFERRED: 'REFER', DECLINED: 'DECLINE', PENDING_MANUAL_REVIEW: 'PENDING_MANUAL_REVIEW' };
