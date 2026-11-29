'use client';
import { useState } from 'react';
import { api } from '@whitebank/ui/api';
import { dateTime, DECISION_OUTCOME_LABEL, labelOf, php, rate } from '@whitebank/ui/format';
import { decisionMath, type MathInputs } from '@whitebank/ui/decision-math';
import type { CaseDetail } from '@whitebank/ui/types';
import { Banner, Button, Card, ErrorBanner, Grade, Select, SimTag, Stat, ViewDialog } from '@whitebank/ui/ui';

const IC = { PASS: ['p', '✓'], FAIL: ['f', '✕'], REFER: ['w', '!'], NOT_RUN: ['n', '-'] } as const;

/** Bureau file depth in staff words. The engine's stored strings keep the code so decision replay still matches. */
const FILE_DEPTH_LABEL: Record<string, string> = { FULL: 'Full file', THIN: 'Thin file', NO_HIT: 'No hit' };
const fileDepthText = (v: string) => v.replace(/\b(FULL|THIN|NO_HIT)\b/, (code) => FILE_DEPTH_LABEL[code]);

/** Decision summary, policy rule results, screening and bureau data for one decision record (latest by default). */
/**
 * The decision cards. `part` splits them across the case tabs (revamp-ui D11): `summary` on Overview, `detail`
 * (computation, policy rules, screening, bureau) on Decision. The page owns which record is selected, so both agree.
 */
export function DecisionPanel({ detail, part = 'all', selected = null, onSelect }: { detail: CaseDetail; part?: 'summary' | 'detail' | 'all'; selected?: string | null; onSelect?: (id: string) => void }) {
  const setSelected = (id: string) => onSelect?.(id);
  const [replay, setReplay] = useState<{ matches: boolean } | null>(null);
  const [error, setError] = useState<unknown>(null);
  // The breakdown opens in a dialog on request (Andrei's review); the total is already on the summary.
  const [showBreakdown, setShowBreakdown] = useState(false);
  const d = detail.decisions.find((x) => x.id === selected) ?? detail.latestDecision;
  if (!d) return null;
  const r = d.result;
  const b = d.inputs.bureau;
  const params = detail.ruleSets?.[d.ruleSetVersion];
  const m = params ? decisionMath(d.inputs as unknown as MathInputs, params, r) : null;
  const ruleValue = (id: string, v: string) => {
    if (id === 'RF_ABOVE_AUTO_LIMIT' && m) return `${php(m.amountCentavos)} vs limit ${php(m.autoLimit.limitCentavos)}`;
    if (id === 'RF_THIN_FILE') return fileDepthText(v);
    return v;
  };
  const doReplay = async () => {
    setError(null);
    try { setReplay(await api<{ matches: boolean }>(`/decisions/${d.id}/replay`)); } catch (e) { setError(e); }
  };
  // Score scale 450-820 with the decline/approve band edges marked.
  const pos = (s: number) => `${Math.max(0, Math.min(100, ((s - 450) / 370) * 100))}%`;

  const summary = part !== 'detail';
  const more = part !== 'summary';
  return (
    <>
      {summary && <Card title="Decision summary" actions={
        <div className="acts">
          {detail.decisions.length > 1 && (
            <Select value={d.id} onValueChange={(v) => { setSelected(v); setReplay(null); }} aria-label="Decision record" className="h-8 w-auto py-1 text-[13px]"
              options={detail.decisions.map((x): [string, string] => [x.id, `Record #${x.sequence}: ${labelOf(DECISION_OUTCOME_LABEL, x.outcome)}`])} />
          )}
          <Button variant="secondary" size="sm" onClick={doReplay}>Replay decision</Button>
        </div>
      }>
        <div className="dec-sum">
          <div>
            {r.score !== null ? (
              <div className="score">
                <span className="big">{r.score}</span><Grade g={r.grade} />
                <div className="score-band">
                  <div className="scale" style={{ background: `linear-gradient(90deg,color-mix(in srgb,var(--tone-red-fg) 30%,transparent) 0 ${pos(600)},color-mix(in srgb,var(--tone-amber-fg) 30%,transparent) ${pos(600)} ${pos(700)},color-mix(in srgb,var(--tone-green-fg) 30%,transparent) ${pos(700)} 100%)` }}><i style={{ left: pos(r.score) }} /></div>
                  <small className="muted">Bands from {d.ruleSetVersion}: decline below 600, refer 600-699, approve 700+</small>
                </div>
              </div>
            ) : (
              <p className="muted m-0">{d.outcome === 'DECLINE' ? 'Not scored: a knockout rule failed first.' : !d.inputs.kyc ? 'Not scored: the KYC and AML screening did not respond.' : 'Not scored: the credit bureau did not respond.'}</p>
            )}
            {r.reasons.length > 0 && (
              <>
                <div className="sec-t">{d.outcome === 'DECLINE' ? 'Decline reasons' : d.outcome === 'PENDING_MANUAL_REVIEW' ? 'Why manual review' : 'Referral reasons'}</div>
                <div>{r.reasons.map((x) => <span key={x.code} className="chip neg" title={x.code}>{x.message}</span>)}</div>
              </>
            )}
            {r.suggestion && d.outcome === 'REFER' && (
              <div className="sys-rec">
                <span className="muted">System recommendation: </span>
                <b className="strong">{r.suggestion.action === 'DECLINE' ? 'Decline' : `${r.suggestion.action === 'APPROVE' ? 'Approve' : 'Counter-offer'} ${php(r.suggestion.amountCentavos).replace('.00', '')} over ${r.suggestion.tenorMonths} months`}</b>
              </div>
            )}
          </div>
          <Stat items={[
            ['Debt-to-income', `${r.dtiPct.toFixed(1)}% incl. new loan`],
            ['Price', r.rateBpMonthly != null ? `${rate(r.rateBpMonthly)} add-on` : r.grade ? 'Product fixed rate' : '-'],
            ['Rule set / engine', `${d.ruleSetVersion} / ${d.engineVersion}`],
            ['Decided', `${dateTime(d.createdAt)} (record #${d.sequence})`],
          ]} />
        </div>
        {replay && <div className="mt-3"><Banner tone={replay.matches ? 'ok' : 'bad'} title={replay.matches ? 'Reproduced.' : 'Mismatch.'}>{replay.matches ? `Re-running ${d.ruleSetVersion} on the stored inputs gives the identical result.` : 'The stored result does not match a re-run on the stored inputs.'}</Banner></div>}
        {error ? <div className="mt-3"><ErrorBanner error={error} /></div> : null}
      </Card>}

      {more && <><Card title="Policy rule results" tag={`Rule set ${d.ruleSetVersion}`}>
        <div className="rr-grid">
          {r.ruleResults.map((x) => (
            <div key={x.id} className="rr"><span className={`ic ${IC[x.status][0]}`}>{IC[x.status][1]}</span><span>{x.name}</span><span className="v">{ruleValue(x.id, x.value)}</span></div>
          ))}
        </div>
        {r.scoreBreakdown.length > 0 && (
          <div className="mt-2">
            <Button variant="secondary" size="sm" aria-haspopup="dialog" onClick={() => setShowBreakdown(true)}>Show scorecard breakdown</Button>
            <ViewDialog open={showBreakdown} title={`Scorecard breakdown: ${r.score}`} onClose={() => setShowBreakdown(false)}>
              {r.scoreBreakdown.map((f) => (
                <div key={f.factor} className="rr"><span>{f.factor.startsWith('Bureau file ') ? `Bureau file: ${fileDepthText(f.factor.slice(12))}` : f.factor}</span><span className="v">{f.points > 0 ? `+${f.points}` : f.points}</span></div>
              ))}
              <div className="rr"><b className="strong">Total score</b><span className="v strong">{r.score}</span></div>
            </ViewDialog>
          </div>
        )}
      </Card>

      <div className="svc-grid">
        <Card title={<span>KYC and AML screening <SimTag /></span>}>
          {d.inputs.kyc ? (
            <>
              <div className="svc-checks">
                <SvcCheck ok={d.inputs.kyc.identityVerified} label="Identity" value={d.inputs.kyc.identityVerified ? 'Verified' : 'Not verified'} />
                <SvcCheck ok={!d.inputs.kyc.sanctionsMatch} label="Sanctions" value={d.inputs.kyc.sanctionsMatch ? 'Match found' : 'Clear'} />
              </div>
              <p className="svc-meta">{d.inputs.kyc.provider} · <span className="mono">{d.inputs.kyc.reference}</span></p>
            </>
          ) : (
            <Banner tone="bad" title="Unavailable.">The screening call failed ({d.inputs.kycError}). The case was routed to manual review instead of being declined.</Banner>
          )}
        </Card>

        <Card title={<span>Credit bureau <SimTag /></span>}>
          {b ? (
            <>
              <div className="svc-checks">
                <SvcCheck ok={b.fileDepth === 'FULL'} warn={b.fileDepth !== 'FULL'} label="Credit file" value={b.fileDepth === 'FULL' ? 'Full file' : b.fileDepth === 'THIN' ? 'Thin file' : 'No hit'} />
                <SvcCheck ok={b.tradeLines > 0} warn={b.tradeLines === 0} label="Trade lines" value={String(b.tradeLines)} />
              </div>
              <p className="svc-meta">{b.provider} · <span className="mono">{b.bureauRef}</span></p>
            </>
          ) : (
            <Banner tone="bad" title="Unavailable.">The bureau call failed ({d.inputs.bureauError}). The case was routed to manual review instead of being declined.</Banner>
          )}
        </Card>
      </div>
</>}
    </>
  );
}

/** One screening or bureau result: a pass, warning or fail mark, the check and its result. */
function SvcCheck({ ok, warn, label, value }: { ok: boolean; warn?: boolean; label: string; value: string }) {
  const kind = ok ? 'p' : warn ? 'w' : 'f';
  return (
    <div className="svc-check">
      <span className={`ic ${kind}`} aria-hidden="true">{ok ? '✓' : warn ? '!' : '✕'}</span>
      <span className="grow"><small>{label}</small><b>{value}</b></span>
    </div>
  );
}

