'use client';
import { useState } from 'react';
import { api } from '@whitebank/ui/api';
import { dateTime, DECISION_OUTCOME_LABEL, labelOf, php, rate } from '@whitebank/ui/format';
import { decisionMath, permillePct, type DecisionMath, type MathInputs } from '@whitebank/ui/decision-math';
import type { CaseDetail } from '@whitebank/ui/types';
import { Banner, Button, Card, ErrorBanner, Grade, Select, SimTag, Stat } from '@whitebank/ui/ui';

const IC = { PASS: ['p', '✓'], FAIL: ['f', '✕'], REFER: ['w', '!'], NOT_RUN: ['n', '-'] } as const;

/** Decision summary, policy rule results, screening and bureau data for one decision record (latest by default). */
export function DecisionPanel({ detail }: { detail: CaseDetail }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [replay, setReplay] = useState<{ matches: boolean } | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [showBreakdown, setShowBreakdown] = useState(true);
  const d = detail.decisions.find((x) => x.id === selected) ?? detail.latestDecision;
  if (!d) return null;
  const r = d.result;
  const b = d.inputs.bureau;
  const params = detail.ruleSets?.[d.ruleSetVersion];
  const m = params ? decisionMath(d.inputs as unknown as MathInputs, params, r) : null;
  const ruleValue = (id: string, v: string) => (id === 'RF_ABOVE_AUTO_LIMIT' && m ? `${php(m.amountCentavos)} vs limit ${php(m.autoLimit.limitCentavos)}` : v);
  const doReplay = async () => {
    setError(null);
    try { setReplay(await api<{ matches: boolean }>(`/decisions/${d.id}/replay`)); } catch (e) { setError(e); }
  };
  // Score scale 450-820 with the decline/approve band edges marked.
  const pos = (s: number) => `${Math.max(0, Math.min(100, ((s - 450) / 370) * 100))}%`;

  return (
    <>
      <Card title="Decision summary" actions={
        <div className="acts" style={{ alignItems: 'center' }}>
          {detail.decisions.length > 1 && (
            <Select value={d.id} onValueChange={(v) => { setSelected(v); setReplay(null); }} aria-label="Decision record" className="h-8 w-auto py-1 text-[12.5px]"
              options={detail.decisions.map((x): [string, string] => [x.id, `Record #${x.sequence}: ${labelOf(DECISION_OUTCOME_LABEL, x.outcome)}`])} />
          )}
          <Button variant="secondary" size="sm" onClick={doReplay}>Replay decision</Button>
        </div>
      }>
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0,1.5fr) minmax(160px,1fr)' }}>
          <div>
            {r.score !== null ? (
              <div className="score">
                <span className="big">{r.score}</span><Grade g={r.grade} />
                <div style={{ flex: 1 }}>
                  <div className="scale" style={{ background: `linear-gradient(90deg,var(--red-100) 0 ${pos(600)},var(--gold-100) ${pos(600)} ${pos(700)},var(--green-100) ${pos(700)} 100%)` }}><i style={{ left: pos(r.score) }} /></div>
                  <small className="muted">Bands from {d.ruleSetVersion}: decline below 600, refer 600-699, approve 700+</small>
                </div>
              </div>
            ) : (
              <p className="muted" style={{ margin: 0 }}>{d.outcome === 'DECLINE' ? 'Not scored: a knockout rule failed first.' : !d.inputs.kyc ? 'Not scored: the KYC and AML screening did not respond.' : 'Not scored: the credit bureau did not respond.'}</p>
            )}
            {r.reasons.length > 0 && (
              <>
                <div className="sec-t">{d.outcome === 'DECLINE' ? 'Decline reasons' : d.outcome === 'PENDING_MANUAL_REVIEW' ? 'Why manual review' : 'Referral reasons'}</div>
                <div>{r.reasons.map((x) => <span key={x.code} className="chip neg" title={x.code}>{x.message}</span>)}</div>
              </>
            )}
            {r.suggestion && d.outcome === 'REFER' && (
              <div className="card" style={{ marginTop: 12, padding: '8px 12px', boxShadow: 'none', background: 'var(--slate-050)', fontSize: 13 }}>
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
        {replay && <div style={{ marginTop: 12 }}><Banner tone={replay.matches ? 'ok' : 'bad'} title={replay.matches ? 'Reproduced.' : 'Mismatch.'}>{replay.matches ? `Re-running ${d.ruleSetVersion} on the stored inputs gives the identical result.` : 'The stored result does not match a re-run on the stored inputs.'}</Banner></div>}
        {error ? <div style={{ marginTop: 12 }}><ErrorBanner error={error} /></div> : null}
      </Card>

      {m && <ComputationCard m={m} />}

      <Card title="Policy rule results" tag={`Rule set ${d.ruleSetVersion}`}>
        {r.ruleResults.map((x) => (
          <div key={x.id} className="rr"><span className={`ic ${IC[x.status][0]}`}>{IC[x.status][1]}</span><span>{x.name}</span><span className="v">{ruleValue(x.id, x.value)}</span></div>
        ))}
        {r.scoreBreakdown.length > 0 && (
          <div style={{ marginTop: 8 }}>
            <Button variant="secondary" size="sm" onClick={() => setShowBreakdown((s) => !s)}>{showBreakdown ? 'Hide' : 'Show'} scorecard breakdown</Button>
            {showBreakdown && r.scoreBreakdown.map((f) => (
              <div key={f.factor} className="rr"><span>{f.factor}</span><span className="v">{f.points > 0 ? `+${f.points}` : f.points}</span></div>
            ))}
            {showBreakdown && <div className="rr"><b className="strong">Total score</b><span className="v strong">{r.score}</span></div>}
          </div>
        )}
      </Card>

      <Card title={<span>KYC and AML screening <SimTag /></span>}>
        {d.inputs.kyc ? (
          <Stat items={[['Provider', d.inputs.kyc.provider], ['Reference', d.inputs.kyc.reference], ['Identity', d.inputs.kyc.identityVerified ? 'Verified' : 'Not verified'], ['Sanctions', d.inputs.kyc.sanctionsMatch ? 'Match' : 'Clear']]} />
        ) : (
          <Banner tone="bad" title="Unavailable.">The screening call failed ({d.inputs.kycError}). The case was routed to manual review instead of being declined.</Banner>
        )}
      </Card>

      <Card title={<span>Credit bureau <SimTag /></span>}>
        {b ? (
          <Stat items={[['Provider', b.provider], ['Reference', b.bureauRef], ['File', b.fileDepth === 'FULL' ? 'Full file' : b.fileDepth === 'THIN' ? 'Thin file' : 'No hit'], ['Trade lines', String(b.tradeLines)]]} />
        ) : (
          <Banner tone="bad" title="Unavailable.">The bureau call failed ({d.inputs.bureauError}). The case was routed to manual review instead of being declined.</Banner>
        )}
      </Card>
    </>
  );
}

/** One computation line: what it is, the working with the real numbers, and the result. */
function Line({ label, working, result }: { label: string; working: string; result: string }) {
  return (
    <div className="rr" style={{ alignItems: 'flex-start' }}>
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span>{label}</span>
        <small className="muted" style={{ fontVariantNumeric: 'tabular-nums' }}>{working}</small>
      </span>
      <span className="v strong">{result}</span>
    </div>
  );
}

/** How the affordability numbers were computed, recomputed from the stored inputs with the engine's own functions. */
function ComputationCard({ m }: { m: DecisionMath }) {
  const pct = (bp: number) => `${(bp / 100).toFixed(2)}%`;
  const debt = m.obligationsCentavos + m.affordability.installmentCentavos;
  return (
    <Card title="How the numbers were computed" tag="Recomputed from the stored inputs">
      <Line label="Loan requested" working={`${php(m.amountCentavos)} over ${m.tenorMonths} months`} result={php(m.amountCentavos)} />
      <Line label="Add-on interest for affordability"
        working={`${php(m.amountCentavos)} x ${pct(m.affordability.rateBp)} per month x ${m.tenorMonths} months (affordability rate, used before the grade is known)`}
        result={php(m.affordability.interestCentavos)} />
      <Line label="New monthly installment (largest month)"
        working={`(${php(m.amountCentavos)} + ${php(m.affordability.interestCentavos)}) / ${m.tenorMonths}, the last month carries the centavo remainders`}
        result={php(m.affordability.installmentCentavos)} />
      <Line label="Income used"
        working={m.income.source === 'verified'
          ? `Verified income (declared ${php(m.income.declaredCentavos)})`
          : 'Declared income (no verified income)'}
        result={php(m.income.usedCentavos)} />
      <Line label="Debt-to-income"
        working={`(${php(m.obligationsCentavos)} existing + ${php(m.affordability.installmentCentavos)} new) / ${php(m.income.usedCentavos)} = ${php(debt)} / ${php(m.income.usedCentavos)}, rounded down to 0.1%. Refer above ${m.dti.referPct}%, decline above ${m.dti.maxPct}%`}
        result={permillePct(m.dti.permille)} />
      <Line label="Declared vs verified income gap"
        working={m.incomeGap.verified
          ? `|${php(m.income.declaredCentavos)} - ${php(m.income.verifiedCentavos ?? 0)}| / ${php(m.income.declaredCentavos)}, refer above ${m.incomeGap.limitPct}%`
          : 'No verified income, so no gap is measured'}
        result={permillePct(m.incomeGap.permille)} />
      <Line label="Auto-approval limit"
        working={`${php(m.amountCentavos)} requested vs ${php(m.autoLimit.limitCentavos)} limit`}
        result={m.autoLimit.within ? 'Within' : 'Above'} />
      {m.priced && (
        <Line label={`Price for grade ${m.priced.grade}`}
          working={`${php(m.amountCentavos)} x ${pct(m.priced.rateBp)} per month x ${m.tenorMonths} months = ${php(m.priced.interestCentavos)} interest; total ${php(m.priced.totalCentavos)}, largest installment ${php(m.priced.installmentCentavos)}`}
          result={`${pct(m.priced.rateBp)} / month`} />
      )}
      {!m.dti.matchesStored && (
        <div style={{ marginTop: 8 }}><Banner tone="bad" title="Mismatch.">This recomputed debt-to-income differs from the one stored in the decision record. The stored value is the one the decision used.</Banner></div>
      )}
    </Card>
  );
}
