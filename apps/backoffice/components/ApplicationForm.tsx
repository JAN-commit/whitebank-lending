'use client';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@whitebank/ui/api';
import { centavosToPesosInput, pesosToCentavos, php } from '@whitebank/ui/format';
import type { Applicant, Application, Product, Quote } from '@whitebank/ui/types';
import { applyServerErrors, contextZodResolver, Controller, focusFirstInvalid, useForm, useWatch } from '@whitebank/ui/form';
import { applicationSchema, type ApplicationOutput, type ApplicationValues, type ProductLimits } from '@whitebank/ui/schemas/application';
import { Banner, Button, Card, Checkbox, ConfirmDialog, cx, Field, Input, MoneyInput, Select, SimTag } from '@whitebank/ui/ui';

/** The three borrower consents (PRD LND-INT-006). The API stores each with its own time and refuses submit until all are given. */
const CONSENTS = [
  { field: 'consentCreditCheck', column: 'consentCreditCheckAt', label: 'Credit bureau check', detail: 'pull and use the borrower\'s credit report for this application' },
  { field: 'consentDataProcessing', column: 'consentDataProcessingAt', label: 'Data processing (Data Privacy Act)', detail: 'process the borrower\'s personal data to assess and service the loan' },
  { field: 'consentTerms', column: 'consentTermsAt', label: 'Terms and conditions', detail: 'personal loan terms, consent version PL-CONSENT-v2' },
] as const;

/** Prototype defaults for a new assisted application. */
const NEW_DEFAULTS = { amount: '300,000', tenor: '24', purpose: 'Home improvement' };
const GRADE_C_RATE_BP = 160;

/** Age in whole years on today's date (display only; the engine uses the submission date). */
function ageOf(birthDate: string) {
  const [y, m, d] = birthDate.split('-').map(Number);
  const now = new Date();
  return now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
}

/** Indicative regular installment at grade C add-on pricing, integer centavos (same rounding as the schedule). */
function indicativeInstallment(principal: number, tenor: number) {
  const interest = Math.floor((principal * GRADE_C_RATE_BP * tenor + 5_000) / 10_000);
  return Math.floor(principal / tenor) + Math.floor(interest / tenor);
}

type ConsentField = (typeof CONSENTS)[number]['field'];

/** API field names that differ from the form's (the form holds pesos and months as text). */
const FIELD_MAP = { requestedAmountCentavos: 'amount', requestedTenorMonths: 'tenor' };
type BannerInfo = { title: string; message: string | null; fieldErrors: string[] } | null;

/**
 * Capture or edit a draft. react-hook-form with the shared Zod schema (ADR-003 R6): an invalid form never calls the API,
 * messages sit under each field, and API field errors land on the same fields. The API re-validates everything.
 */
export function ApplicationForm({ existing, onSaved, onSubmitted }: {
  existing?: Application;
  onSaved: (app: Application) => void;
  onSubmitted: (id: string) => void;
}) {
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [banner, setBanner] = useState<BannerInfo>(null);
  const [lastError, setLastError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<ApplicationOutput | null>(null);
  /** The saved draft. On the new page it is created by "Save draft". */
  const [draft, setDraft] = useState<Application | undefined>(existing);
  const [fetchedQuote, setQuote] = useState<Quote | null>(null);
  const [quoteErr, setQuoteErr] = useState(false);

  // One product in this release (personal loan); an existing draft keeps the product it was created with.
  const product = products.find((p) => p.id === existing?.productId) ?? products[0];
  // The product's limits reach the resolver through react-hook-form's `context`, refreshed on every render.
  const limits: ProductLimits = product ?? { minAmountCentavos: 0, maxAmountCentavos: Number.MAX_SAFE_INTEGER, minTenorMonths: 1, maxTenorMonths: 1200 };
  const form = useForm<ApplicationValues, ProductLimits, ApplicationOutput>({
    mode: 'onSubmit', reValidateMode: 'onChange', shouldFocusError: true, context: limits,
    resolver: contextZodResolver((p: ProductLimits) => applicationSchema(p, 'draft')),
    defaultValues: {
      applicantId: existing?.applicantId ?? '',
      amount: existing ? centavosToPesosInput(existing.requestedAmountCentavos) : NEW_DEFAULTS.amount,
      tenor: existing ? (existing.requestedTenorMonths ? String(existing.requestedTenorMonths) : '') : NEW_DEFAULTS.tenor,
      purpose: existing ? existing.purpose ?? '' : NEW_DEFAULTS.purpose,
      ...(Object.fromEntries(CONSENTS.map((c) => [c.field, !!existing?.[c.column]])) as Record<ConsentField, boolean>),
    },
  });
  const { errors } = form.formState;
  const [applicantId, amount, tenor, purpose] = useWatch({ control: form.control, name: ['applicantId', 'amount', 'tenor', 'purpose'] });

  useEffect(() => {
    Promise.all([api<Applicant[]>('/catalog/applicants'), api<Product[]>('/catalog/products')])
      .then(([a, p]) => { setApplicants(a); setProducts(p); })
      .catch((e) => { setLastError(e); setBanner(applyServerErrors(form, e)); });
  }, [form]);

  const applicant = applicants.find((a) => a.id === applicantId);
  const amountCentavos = amount ? pesosToCentavos(amount) : null;
  const tenorN = /^\d+$/.test(tenor ?? '') ? Number(tenor) : null;

  // Loan calculator: core's figures at grade C pricing, refreshed as the terms change.
  // A quote is shown only while the terms are within the product, so invalid terms hide it without resetting state.
  const termsValid = !!product && amountCentavos !== null && tenorN !== null
    && amountCentavos >= product.minAmountCentavos && amountCentavos <= product.maxAmountCentavos
    && tenorN >= product.minTenorMonths && tenorN <= product.maxTenorMonths;
  const quote = termsValid ? fetchedQuote : null;
  useEffect(() => {
    if (!termsValid) return;
    const t = setTimeout(() => {
      api<Quote>(`/catalog/quote?amountCentavos=${amountCentavos}&tenorMonths=${tenorN}`).then((q) => { setQuote(q); setQuoteErr(false); }).catch(() => { setQuote(null); setQuoteErr(true); });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when the terms change
  }, [amountCentavos, tenorN]);

  const payload = (v: ApplicationOutput) => ({
    ...(v.amount !== null ? { requestedAmountCentavos: v.amount } : {}),
    ...(v.tenor !== null ? { requestedTenorMonths: v.tenor } : {}),
    ...(v.purpose ? { purpose: v.purpose } : {}),
    consentCreditCheck: v.consentCreditCheck, consentDataProcessing: v.consentDataProcessing, consentTerms: v.consentTerms,
  });

  const fail = (e: unknown) => { setLastError(e); setBanner(applyServerErrors(form, e, FIELD_MAP)); };

  const save = async (v: ApplicationOutput, notify = true): Promise<Application | null> => {
    setBusy(true);
    setBanner(null);
    setLastError(null);
    try {
      const app = draft
        ? await api<Application>(`/applications/${draft.id}`, { method: 'PATCH', body: payload(v) })
        : await api<Application>('/applications', { method: 'POST', body: { applicantId: v.applicantId, productId: product?.id, ...payload(v) } });
      setDraft(app);
      if (notify) onSaved(app);
      return app;
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy(false);
    }
  };

  /**
   * Validates, then runs `then` with the parsed values; an invalid form never calls the API. Submit also needs the
   * three consents and filled terms (the schema's submit rules), shown on the consent group and the fields.
   */
  const validated = (mode: 'draft' | 'submit', then: (v: ApplicationOutput) => void) => form.handleSubmit((v) => {
    if (mode === 'submit') {
      const r = applicationSchema(limits, 'submit').safeParse(form.getValues());
      if (!r.success) {
        for (const i of r.error.issues) form.setError((i.path[0] === 'consents' ? 'root.consents' : i.path.join('.')) as never, { type: 'submit', message: i.message });
        focusFirstInvalid();
        return;
      }
    }
    then(v);
  }, () => focusFirstInvalid());

  const submit = async () => {
    if (!confirming) return;
    const app = await save(confirming, false);
    if (!app) { setConfirming(null); return; }
    setBusy(true);
    try {
      await api(`/applications/${app.id}/submit`, { method: 'POST' });
      onSubmitted(app.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      setConfirming(null);
    }
  };

  const useDemo = () => {
    if (!applicant?.demoHint) return;
    form.setValue('amount', centavosToPesosInput(applicant.demoHint.amountCentavos), { shouldValidate: form.formState.isSubmitted });
    form.setValue('tenor', String(applicant.demoHint.tenorMonths), { shouldValidate: form.formState.isSubmitted });
    if (!purpose) form.setValue('purpose', 'Home improvement');
  };

  const wide = !existing;
  const install = quote ? quote.regularInstallmentCentavos : amountCentavos !== null && tenorN && tenorN > 0 ? indicativeInstallment(amountCentavos, tenorN) : null;
  const declared = applicant?.declaredMonthlyIncomeCentavos ?? 0;
  const customer = (
    <Card title="1 · Customer">
      <Field label="Existing customer (from core)" required error={errors.applicantId?.message} hint="Selecting a customer pre-fills their details from core banking (simulated).">
        <Controller control={form.control} name="applicantId" render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange} disabled={!!draft} invalid={!!errors.applicantId} placeholder="Select customer..." aria-label="Existing customer"
            options={applicants.map((a) => [a.id, `${a.fullName} · ${a.cif ?? 'New to bank'}`])} />
        )} />
      </Field>
      <div className="frow">
        <Field label="Full name"><Input value={applicant?.fullName ?? ''} disabled /></Field>
        <Field label="Age"><Input value={applicant ? String(ageOf(applicant.birthDate)) : ''} disabled /></Field>
      </div>
      <Field label="Employer"><Input value={applicant ? `${applicant.employer} · ${applicant.employmentYears} years` : ''} disabled /></Field>
      {applicant && (
        <p style={{ margin: 0, fontSize: 12.5 }}>
          <span className="corelbl">Read live from core banking</span>{' '}
          <span className="muted">{applicant.cif ? `${applicant.cif} · ${applicant.salaryCreditingCustomer ? 'salary credited to a Kalinaw account' : 'no salary crediting'}` : 'New to bank: no deposit history'}</span>
        </p>
      )}
    </Card>
  );

  const request = (
    <Card title="2 · Loan request">
      <div className="frow">
        <Field label="Product"><Input value={product?.name ?? ''} disabled aria-label="Product" /></Field>
        <Field label="Purpose" error={errors.purpose?.message}>
          <Input placeholder="e.g. Home improvement" maxLength={200} aria-invalid={!!errors.purpose || undefined} {...form.register('purpose')} />
        </Field>
      </div>
      <div className="frow">
        <Field label="Amount (₱)" required error={errors.amount?.message} hint={product ? `${php(product.minAmountCentavos).replace('.00', '')} to ${php(product.maxAmountCentavos).replace('.00', '')}` : undefined}>
          <MoneyInput placeholder="300,000" aria-invalid={!!errors.amount || undefined} {...form.register('amount')} />
        </Field>
        <Field label="Tenor (months)" required error={errors.tenor?.message} hint={product ? `${product.minTenorMonths} to ${product.maxTenorMonths} months` : undefined}>
          <Input inputMode="numeric" placeholder="24" aria-invalid={!!errors.tenor || undefined} {...form.register('tenor')} />
        </Field>
      </div>
      <div className="frow">
        <Field label="Declared monthly income (₱)"><Input value={applicant ? php(declared) : ''} disabled /></Field>
        <Field label="Monthly obligations (₱)"><Input value={applicant ? php(applicant.monthlyObligationsCentavos) : ''} disabled /></Field>
      </div>
      <div className="mc">Indicative monthly repayment <b className="num">{install !== null ? php(install) : '-'}</b> <span className="muted">{quote ? 'at grade C pricing · calculated by core' : quoteErr ? 'estimate: core banking is not responding, final figures come from core at the offer' : 'at grade C pricing'}</span>{quote && <SimTag />}</div>
      {applicant?.demoHint && (
        <div style={{ marginTop: 10 }}>
          <Banner tone="info" title="Demo scenario:">
            {applicant.demoHint.expected} with {php(applicant.demoHint.amountCentavos)} / {applicant.demoHint.tenorMonths} months.{' '}
            <Button size="sm" variant="secondary" className="mt-1" onClick={useDemo}>Use these values</Button>
          </Banner>
        </div>
      )}
    </Card>
  );

  const consentsError = errors.root?.consents?.message ?? (errors as Record<string, { message?: string } | undefined>).consents?.message;
  const consent = (
    <Card title="Consent">
      <p className="muted" style={{ margin: '0 0 6px', fontSize: 12.5 }}>Captured on the customer&apos;s behalf; signed consent form on file. All three are required before submitting.</p>
      {CONSENTS.map((c) => (
        <Controller key={c.field} control={form.control} name={c.field} render={({ field }) => (
          <Checkbox checked={!!field.value} onCheckedChange={(v) => { field.onChange(v); form.clearErrors('root.consents'); }} label={
            <>
              <b className="strong">{c.label}</b> <span className="muted">- {c.detail}</span>
              {errors[c.field]?.message && <span className="err" style={{ display: 'block', color: 'var(--red-700)', fontWeight: 600 }}>{errors[c.field]?.message}</span>}
            </>
          } />
        )} />
      ))}
      {consentsError && <p className="text-xs font-semibold text-destructive" role="alert" data-form-error tabIndex={-1} style={{ margin: '6px 0 0' }}>{consentsError}</p>}
    </Card>
  );

  const submitCard = (
    <Card title="Submit">
      <p className="muted" style={{ margin: '0 0 10px', fontSize: 12.5 }}>Submitting runs checks and the decision pipeline. Most cases decide in under a minute.</p>
      {banner && (
        <Banner tone="bad" title={banner.title}>
          {banner.message && <div>{banner.message}</div>}
          {banner.fieldErrors.length > 0 && <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>{banner.fieldErrors.map((m, i) => <li key={i}>{m}</li>)}</ul>}
        </Banner>
      )}
      {lastError instanceof ApiError && lastError.code === 'DUPLICATE_APPLICATION' && (
        <p style={{ margin: '8px 0 0' }}><a className="btn sm" href={`/cases/${lastError.body.existingApplicationId as string}`}>Open {String(lastError.body.existingRef)}</a></p>
      )}
      <div className="acts" style={{ marginTop: banner ? 10 : 0 }}>
        <Button variant="accent" disabled={busy || !product} title={!product ? 'Loading products' : undefined} onClick={validated('submit', (v) => setConfirming(v))}>Submit application</Button>
        <Button variant="secondary" disabled={busy || !product} onClick={validated('draft', (v) => void save(v))}>Save draft</Button>
      </div>
    </Card>
  );

  return (
    <>
      <div className={cx(wide ? 'split' : 'stack')}>
        <div className="stack">{customer}{request}</div>
        <div className="stack">{consent}{submitCard}</div>
      </div>
      <ConfirmDialog open={!!confirming} title="Submit application for automated decision?" confirmLabel="Submit" busy={busy} onConfirm={submit} onCancel={() => setConfirming(null)}>
        <p>{applicant?.fullName}: {confirming?.amount != null ? php(confirming.amount) : '-'} over {confirming?.tenor ?? '-'} months.</p>
        <p className="muted">The credit decision runs immediately (simulated bureau). The application can no longer be edited after submission.</p>
      </ConfirmDialog>
    </>
  );
}
