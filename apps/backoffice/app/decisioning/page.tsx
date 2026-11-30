'use client';
import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@whitebank/ui/icons';
import { Shell } from '@/components/Shell';
import { Badge, Banner, Button, Card, ErrorBanner, Field, Input, Kpi, Kv, ListState, MoneyInput, PageHeader, ProblemBanner, Textarea, toast } from '@whitebank/ui/ui';
import { FormDialog, useServerErrors, useWatch, useZodForm } from '@whitebank/ui/form';
import { automationSchema, type RuleChangeOutput, ruleChangeSchema, type RuleChangeValues, ruleReviewSchema } from '@whitebank/ui/schemas/governance';
import { api } from '@whitebank/ui/api';
import { AUTOMATION_MODE_LABEL, centavosToPesosInput, dateTime, labelOf, pesosToCentavos, RESTORED_ACTIVITY_LABEL, ROLE_LABEL, RULE_SET_STATUS_LABEL } from '@whitebank/ui/format';
import { useSession } from '@whitebank/ui/session';
import type { Role } from '@whitebank/ui/types';

type Mode = 'LIVE' | 'SHADOW' | 'OFF';
type Config = { version: string; knockouts: { minAge: number; maxAge: number; maxDtiPct: number }; referral: { dtiReferPct: number; incomeMismatchPct: number }; bands: { approveMin: number; declineBelow: number }; thinFileCapCentavos: number };
type RuleSet = {
  id: string; version: string; config: Config; status: 'DRAFT' | 'IN_REVIEW' | 'PUBLISHED' | 'REJECTED'; baseVersion: string | null; changeNote: string | null;
  createdById: string | null; createdByName: string | null; reviewedByName: string | null; reviewNote: string | null; active: boolean;
};
type Overview = {
  product: { code: string; name: string; activeRuleSetVersion: string; automationMode: Mode; killSwitch: boolean };
  ruleSets: RuleSet[];
  activity: { id: string; actorName: string; actorRole: string; action: string; target: string; details: Record<string, unknown>; createdAt: string }[];
};
type Outcome = 'APPROVE' | 'REFER' | 'DECLINE' | 'PENDING_MANUAL_REVIEW';
type Report = {
  candidateVersion: string; total: number; changed: number; before: Record<Outcome, number>; after: Record<Outcome, number>;
  rows: { applicationId: string; ref: string; applicantName: string; beforeVersion: string; beforeOutcome: Outcome; afterOutcome: Outcome; beforeScore: number | null; afterScore: number | null }[];
};

const STATUS_TONE = { DRAFT: 'gray', IN_REVIEW: 'amber', PUBLISHED: 'green', REJECTED: 'red' } as const;
const OUTCOME_LABEL: Record<Outcome, string> = { APPROVE: 'Approve', REFER: 'Refer', DECLINE: 'Decline', PENDING_MANUAL_REVIEW: 'Pending manual review' };
type FieldKey = keyof RuleChangeOutput & keyof RuleChangeValues;
const FIELDS: { key: FieldKey; label: string; hint: string; get: (c: Config) => number; money?: boolean }[] = [
  { key: 'approveMin', label: 'Auto-approve from score', hint: '700 to 900, above the decline-below score', get: (c) => c.bands.approveMin },
  { key: 'declineBelow', label: 'Decline below score', hint: '300 to 900', get: (c) => c.bands.declineBelow },
  { key: 'minAge', label: 'Minimum age', hint: 'Knockout, 18 to 30', get: (c) => c.knockouts.minAge },
  { key: 'maxAge', label: 'Maximum age', hint: 'Knockout, 55 to 75', get: (c) => c.knockouts.maxAge },
  { key: 'maxDtiPct', label: 'Debt-to-income cap (%)', hint: 'Knockout, 30 to 80', get: (c) => c.knockouts.maxDtiPct },
  { key: 'dtiReferPct', label: 'Debt-to-income referral (%)', hint: 'At least 20, below the cap', get: (c) => c.referral.dtiReferPct },
  { key: 'incomeMismatchPct', label: 'Income mismatch tolerance (%)', hint: 'Declared vs verified, 5 to 50', get: (c) => c.referral.incomeMismatchPct },
  { key: 'thinFileCapCentavos', label: 'Thin file suggestion cap (PHP)', hint: 'Largest amount suggested for a thin file', get: (c) => c.thinFileCapCentavos, money: true },
];
/** API field names from a nested DTO error (`changes.maxAge`) land on the same form field. */
const FIELD_MAP = Object.fromEntries(FIELDS.map((f) => [`changes.${f.key}`, f.key]));

/** Form values for a rule set config (pesos as text for the money field), or blanks before the overview loads. */
function toForm(c: Config | null, changeNote = ''): RuleChangeValues {
  const v = Object.fromEntries(FIELDS.map((f) => [f.key, !c ? '' : f.money ? centavosToPesosInput(f.get(c)) : String(f.get(c))]));
  return { ...v, changeNote } as RuleChangeValues;
}

/** PRD F8, spec rule-governance "Decisioning screen" (design D6: in the back office, Administration group). */
export default function DecisioningPage() {
  return <Shell crumbs={[{ label: 'Administration' }, { label: 'Decisioning' }]}><Decisioning /></Shell>;
}

function Decisioning() {
  const { user } = useSession();
  const [ov, setOv] = useState<Overview | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [error, setError] = useState<unknown>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [review, setReview] = useState<{ version: string; decision: 'APPROVE' | 'REJECT' } | null>(null);
  const [auto, setAuto] = useState<{ mode?: Mode; killSwitch?: boolean } | null>(null);
  // Rule draft form (ADR-003 R6). Field names are the API's, so the policy field errors land on the same fields.
  const form = useZodForm(ruleChangeSchema(editing ? 'edit' : 'create'), { defaultValues: toForm(null) });
  const { errors } = form.formState;
  const { problem, clear, fail } = useServerErrors(form, FIELD_MAP);
  const watched = useWatch({ control: form.control });

  // The form starts from the active rule set on the first load only; later refreshes keep what the user typed.
  // Depend on `reset`, which react-hook-form keeps stable, not on `form`: useZodForm returns a new object on every
  // render, so `[form]` re-created `load` each render and the mount effect fetched /governance in an endless loop.
  const { reset } = form;
  const load = useCallback((seedForm = false) => {
    setLoadError(null);
    api<Overview>('/governance').then((o) => {
      setOv(o);
      const a = o.ruleSets.find((r) => r.active);
      if (a && seedForm) reset(toForm(a.config));
    }).catch(setLoadError);
  }, [reset]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- first load on mount
  useEffect(() => load(true), [load]);
  const active = ov?.ruleSets.find((r) => r.active);

  if (!user) return null;
  // Cosmetic only: the API checks every role again (GovernanceController @Roles, maker-checker in the service).
  const isRisk = user.role === 'CREDIT_RISK';
  const canReview = user.role === 'CREDIT_RISK' || user.role === 'TENANT_ADMIN';

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try { await fn(); load(); } catch (e) { setError(e); } finally { setBusy(false); }
  };
  /** Fields that differ from the active rule set. Before submit it reads the raw text, only to enable the button. */
  const changes = (v: Partial<Record<string, string | number>>) => {
    if (!active) return {};
    const out: Record<string, number> = {};
    for (const f of FIELDS) {
      const raw = v[f.key];
      const n = typeof raw === 'number' ? raw : f.money ? pesosToCentavos(String(raw ?? '')) : /^\d+$/.test(String(raw ?? '').trim()) ? Number(raw) : null;
      if (n !== null && n !== f.get(active.config)) out[f.key] = n;
    }
    return out;
  };
  /** Validated values only: an invalid draft never calls the API; an API field error lands on its field. */
  const saveDraft = form.handleSubmit(async (v) => {
    setBusy(true);
    clear();
    try {
      const body = editing ? { changes: changes(v), changeNote: v.changeNote || undefined } : { changes: changes(v), changeNote: v.changeNote };
      const r = await api<RuleSet>(editing ? `/governance/rule-sets/${editing}` : '/governance/rule-sets', { method: editing ? 'PUT' : 'POST', body });
      setEditing(r.version);
      toast.success(editing ? `${r.version} saved` : `${r.version} drafted`, 'The harness below shows its effect on past cases.');
      setReport(await api<Report>(`/governance/rule-sets/${r.version}/harness`, { method: 'POST' }));
      load();
    } catch (e) { fail(e); } finally { setBusy(false); }
  });
  /** For the review and automation dialogs: an error is thrown back so the dialog shows it. */
  const act = async (fn: () => Promise<unknown>, done: string) => { await fn(); toast.success(done); load(); };
  const harness = (version: string) => run(async () => setReport(await api<Report>(`/governance/rule-sets/${version}/harness`, { method: 'POST' })));

  return (
    <>
      <PageHeader icon={<Icon.sliders />} title="Decisioning"
        desc="Personal loan rule set versions, the harness on past cases, four-eyes publishing, automation mode and the kill switch. Cases already submitted keep the version they started with." />
      {!ov && <Card><ListState loading={!loadError} error={loadError} onRetry={() => load(true)} empty={false}>{null}</ListState></Card>}
      {ov && (
        <>
          {ov.product.killSwitch && <div className="mb-4"><Banner tone="bad" title="Kill switch is on.">Every new decision goes to a person. Policy knockouts still decline.</Banner></div>}
          <div className="kpis">
            <Kpi label="Active rule set" value={ov.product.activeRuleSetVersion} sub={ov.product.name} />
            <Kpi label="Automation" value={labelOf(AUTOMATION_MODE_LABEL, ov.product.automationMode)} sub={ov.product.automationMode === 'LIVE' ? 'the engine decides' : 'every case to a person'} />
            <Kpi label="Kill switch" value={ov.product.killSwitch ? 'On' : 'Off'} sub={ov.product.killSwitch ? 'every case to a person' : 'normal routing'} />
            <Kpi label="Waiting for review" value={ov.ruleSets.filter((r) => r.status === 'IN_REVIEW').length} sub="needs a second person" />
          </div>
          <ErrorBanner error={error} />

          <div className="split">
            <div className="stack">
              <Card title="Rule set versions" flush>
                <div className="tw"><table className="t" aria-label="Rule set versions">
                  <thead><tr><th>Version</th><th>Status</th><th>Change</th><th>By</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody>{ov.ruleSets.slice().reverse().map((r) => (
                    <tr key={r.id}>
                      <td><b className="mono strong">{r.version}</b>{r.active && <><br /><Badge tone="green">Active</Badge></>}</td>
                      <td><Badge tone={STATUS_TONE[r.status]}>{labelOf(RULE_SET_STATUS_LABEL, r.status)}</Badge></td>
                      <td className="wide"><small>{r.changeNote ?? 'Seeded version'}</small>{r.baseVersion && <><br /><small className="muted">from {r.baseVersion}</small></>}{r.reviewNote && <><br /><small className="muted">Review: {r.reviewNote}</small></>}</td>
                      <td><small>{r.createdByName ?? 'Seeded'}{r.reviewedByName ? <><br /><span className="muted">reviewed by {r.reviewedByName}</span></> : null}</small></td>
                      <td>
                        <div className="acts">
                          <Button size="sm" variant="secondary" disabled={busy} onClick={() => harness(r.version)}>Run harness</Button>
                          {isRisk && r.status === 'DRAFT' && r.createdById === user.id && <>
                            <Button size="sm" variant="secondary" onClick={() => { setEditing(r.version); clear(); form.reset(toForm(r.config, r.changeNote ?? '')); }}>Edit</Button>
                            <Button size="sm" disabled={busy} onClick={() => run(async () => { await api(`/governance/rule-sets/${r.version}/submit`, { method: 'POST' }); toast.success(`${r.version} submitted for review`); })}>Submit for review</Button>
                          </>}
                          {canReview && r.status === 'IN_REVIEW' && r.createdById !== user.id && <>
                            <Button size="sm" onClick={() => setReview({ version: r.version, decision: 'APPROVE' })}>Approve and publish</Button>
                            <Button size="sm" variant="danger" onClick={() => setReview({ version: r.version, decision: 'REJECT' })}>Reject</Button>
                          </>}
                          {canReview && r.status === 'IN_REVIEW' && r.createdById === user.id && <small className="muted">Waiting for a second person</small>}
                        </div>
                      </td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </Card>

              {report && (
                <Card title={`Harness: ${report.candidateVersion}`} tag={`${report.total} past personal loan cases`}>
                  <p className="mt-0 mb-2.5"><b className="strong">{report.changed}</b> of {report.total} decisions would change. Each past case is re-decided from its stored inputs; no case changes.</p>
                  <div className="tw"><table className="t" aria-label="Outcomes before and after">
                    <thead><tr><th>Outcome</th><th className="r">At the time</th><th className="r">With {report.candidateVersion}</th></tr></thead>
                    <tbody>{(Object.keys(OUTCOME_LABEL) as Outcome[]).map((o) => (
                      <tr key={o}><td>{OUTCOME_LABEL[o]}</td><td className="r num">{report.before[o]}</td><td className="r num">{report.after[o]}</td></tr>
                    ))}</tbody>
                  </table></div>
                  {report.rows.length > 0 && (
                    <div className="tw mt-3"><table className="t" aria-label="Cases, changed first">
                      <thead><tr><th>Applicant</th><th>Before</th><th>After</th><th className="r">Score</th></tr></thead>
                      <tbody>{report.rows.map((r) => {
                        const changed = r.beforeOutcome !== r.afterOutcome;
                        return (
                          <tr key={r.applicationId}>
                            <td><b className="strong">{r.applicantName}</b><br /><small className="mono muted">{r.ref}, decided under {r.beforeVersion}</small></td>
                            <td>{OUTCOME_LABEL[r.beforeOutcome]}</td>
                            <td>{changed ? <Badge tone="amber">{OUTCOME_LABEL[r.afterOutcome]}</Badge> : OUTCOME_LABEL[r.afterOutcome]}</td>
                            <td className="r num">{r.afterScore ?? '-'}</td>
                          </tr>
                        );
                      })}</tbody>
                    </table></div>
                  )}
                </Card>
              )}
            </div>

            <div className="stack">
              <Card title="Automation and kill switch">
                <Kv items={[['Product', ov.product.name], ['Mode', labelOf(AUTOMATION_MODE_LABEL, ov.product.automationMode)], ['Kill switch', ov.product.killSwitch ? 'On' : 'Off']]} />
                {canReview && (
                  <div className="acts mt-3">
                    {(['LIVE', 'SHADOW', 'OFF'] as const).filter((m) => m !== ov.product.automationMode).map((m) => (
                      <Button key={m} size="sm" variant="secondary" onClick={() => setAuto({ mode: m })}>Set {labelOf(AUTOMATION_MODE_LABEL, m).toLowerCase()}</Button>
                    ))}
                    <Button size="sm" variant={ov.product.killSwitch ? 'primary' : 'danger'} onClick={() => setAuto({ killSwitch: !ov.product.killSwitch })}>{ov.product.killSwitch ? 'Turn kill switch off' : 'Turn kill switch on'}</Button>
                  </div>
                )}
                <p className="muted mt-2.5 mb-0 text-xs">Shadow mode and off keep the engine&apos;s outcome as a recommendation and send the case to a loan officer. Policy knockouts always decline.</p>
              </Card>

              {isRisk && active && (
                <Card title={editing ? `Edit draft ${editing}` : `New draft from ${active.version}`}>
                  <div className="frow">
                    {FIELDS.map((f) => (
                      <Field key={f.key} label={f.label} hint={f.hint} required error={errors[f.key]?.message}>
                        {f.money
                          ? <MoneyInput aria-invalid={!!errors[f.key] || undefined} {...form.register(f.key)} />
                          : <Input inputMode="numeric" aria-invalid={!!errors[f.key] || undefined} {...form.register(f.key)} />}
                      </Field>
                    ))}
                  </div>
                  <Field label="Change note" required={!editing} hint="Why this change, 5 to 1000 characters." error={errors.changeNote?.message}>
                    <Textarea maxLength={1000} aria-invalid={!!errors.changeNote || undefined} {...form.register('changeNote')} />
                  </Field>
                  <ProblemBanner problem={problem} />
                  <div className="acts">
                    <Button disabled={busy || (!editing && Object.keys(changes(watched)).length === 0)} onClick={() => void saveDraft()}>{editing ? 'Save and run harness' : 'Create draft and run harness'}</Button>
                    {editing && <Button variant="secondary" onClick={() => { setEditing(null); clear(); form.reset(toForm(active.config)); }}>New draft instead</Button>}
                  </div>
                </Card>
              )}
              {!canReview && <Banner tone="info" title="Read-only.">Compliance sees every version, runs the harness and reads the change log.</Banner>}

              <Card title="Change log">
                {ov.activity.length === 0 ? <p className="muted m-0">No configuration changes yet.</p> : (
                  <ul className="hist" aria-label="Configuration change log, newest first">{ov.activity.map((a) => (
                    <li key={a.id}><b>{a.actorName}</b> {labelOf(RESTORED_ACTIVITY_LABEL, a.action).toLowerCase()} <span className="mono">{a.target === 'PL' ? ov.product.name : a.target}</span>
                      {typeof a.details.reason === 'string' && <small>{a.details.reason}</small>}
                      {typeof a.details.note === 'string' && <small>{a.details.note}</small>}
                      {typeof a.details.changeNote === 'string' && <small>{a.details.changeNote}</small>}
                      <small>{ROLE_LABEL[a.actorRole as Role] ?? a.actorRole}, {dateTime(a.createdAt)}</small></li>
                  ))}</ul>
                )}
              </Card>
            </div>
          </div>
        </>
      )}
      {review && (
        <FormDialog key={`${review.version}-${review.decision}`} schema={ruleReviewSchema} defaultValues={{ note: '' }}
          title={review.decision === 'APPROVE' ? `Publish ${review.version}?` : `Reject ${review.version}?`} confirmLabel={review.decision === 'APPROVE' ? 'Approve and publish' : 'Reject'} danger={review.decision === 'REJECT'}
          send={(v) => act(async () => { await api(`/governance/rule-sets/${review.version}/review`, { method: 'POST', body: { decision: review.decision, note: v.note } }); setReview(null); }, review.decision === 'APPROVE' ? `${review.version} published` : `${review.version} rejected`)}
          onCancel={() => setReview(null)}>
          {(f) => <>
            <p className="muted mt-0">{review.decision === 'APPROVE' ? 'New applications will be decided with this version. Cases already submitted keep their version.' : 'The draft stays on record as rejected.'}</p>
            <Field label="Review note" required hint="3 to 1000 characters." error={f.formState.errors.note?.message}><Textarea maxLength={1000} aria-invalid={!!f.formState.errors.note || undefined} {...f.register('note')} /></Field>
          </>}
        </FormDialog>
      )}
      {auto && (
        <FormDialog key={JSON.stringify(auto)} schema={automationSchema} defaultValues={{ reason: '' }}
          title={auto.killSwitch !== undefined ? (auto.killSwitch ? 'Turn the kill switch on?' : 'Turn the kill switch off?') : `Set automation to ${labelOf(AUTOMATION_MODE_LABEL, auto.mode).toLowerCase()}?`}
          confirmLabel="Confirm" danger={auto.killSwitch === true}
          send={(v) => act(async () => { await api('/governance/automation', { method: 'PUT', body: { ...auto, reason: v.reason } }); setAuto(null); }, 'Automation updated')}
          onCancel={() => setAuto(null)}>
          {(f) => <>
            <p className="muted mt-0">Applies to the next decision and is recorded in the change log.</p>
            <Field label="Reason" required hint="5 to 500 characters." error={f.formState.errors.reason?.message}><Textarea maxLength={500} aria-invalid={!!f.formState.errors.reason || undefined} {...f.register('reason')} /></Field>
          </>}
        </FormDialog>
      )}
    </>
  );
}
