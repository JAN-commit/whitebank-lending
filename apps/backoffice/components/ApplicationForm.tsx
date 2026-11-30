'use client';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, ApiError } from '@whitebank/ui/api';
import { byLastName, centavosToPesosInput, CLOSED, demoRequest, listName, longDate, matchesCustomer, nameParts, pesos0, pesosToCentavos, php, pickerLabel, pricingPhrase, rateOf } from '@whitebank/ui/format';
import { useApps } from '@/lib/use-apps';
import type { Applicant, Application, Product, Quote } from '@whitebank/ui/types';
import { payslipGap, scanFailureText, type ScanDocument } from '@/lib/scan';
import { regularInstallment } from '@whitebank/ui/decision-math';
import { applyServerErrors, contextZodResolver, Controller, focusFirstInvalid, useForm, useWatch } from '@whitebank/ui/form';
import { applicationSchema, canOpenStep, CONSENTS_MESSAGE, consentsComplete, PURPOSE_OPTIONS, PURPOSE_OTHER, STEPS, stepErrors, stepFields, type ApplicationOutput, type ApplicationValues, type ProductLimits, type Step } from '@whitebank/ui/schemas/application';
import { Banner, Button, Card, Checkbox, Combobox, ConfirmDialog, EmptyState, Field, Input, Kv, MoneyInput, Select, SimTag, Stepper, toast } from '@whitebank/ui/ui';

/** The three borrower consents (PRD LND-INT-006). The API stores each with its own time and refuses submit until all are given. */
const CONSENTS = [
  { field: 'consentCreditCheck', column: 'consentCreditCheckAt', label: 'Credit bureau check', detail: 'pull and use the borrower\'s credit report for this application' },
  { field: 'consentDataProcessing', column: 'consentDataProcessingAt', label: 'Data processing (Data Privacy Act)', detail: 'process the borrower\'s personal data to assess and service the loan' },
  { field: 'consentTerms', column: 'consentTermsAt', label: 'Terms and conditions', detail: 'personal loan terms, consent version PL-CONSENT-v2' },
] as const;

/** Age in whole years on today's date (display only; the engine uses the submission date). */
function ageOf(birthDate: string) {
  const [y, m, d] = birthDate.split('-').map(Number);
  const now = new Date();
  return now.getFullYear() - y - (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d) ? 1 : 0);
}

type ConsentField = (typeof CONSENTS)[number]['field'];

/** API field names that differ from the form's (the form holds pesos and months as text). */
const FIELD_MAP = { requestedAmountCentavos: 'amount', requestedTenorMonths: 'tenor' };
type BannerInfo = { title: string; message: string | null; fieldErrors: string[] } | null;

/**
 * Capture or edit a draft as a stepper (spec assisted-application-stepper, revamp-ui D12): Customer, Loan request,
 * Preview, then Submit opens a confirmation with the three consents. One react-hook-form with the shared Zod schema
 * (ADR-003 R6): Next checks only the current step, an invalid form never calls the API, and API field errors land on the
 * same fields. The API re-validates everything, including the consents.
 */
export function ApplicationForm({ existing, onSaved, onSubmitted }: {
  existing?: Application;
  onSaved: (app: Application) => void;
  onSubmitted: (id: string) => void;
}) {
  const router = useRouter();
  const { apps: openList } = useApps();
  /** A customer who already has an open application: a dialog offers to open it or pick someone else. No auto redirect. */
  const [conflict, setConflict] = useState<{ id: string; ref: string; name: string; message: string } | null>(null);
  const [applicants, setApplicants] = useState<Applicant[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [banner, setBanner] = useState<BannerInfo>(null);
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState<Step>('customer');
  const [consentOpen, setConsentOpen] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  /** "Other" chosen in the purpose list, or a saved purpose that is not one of the options. */
  const [otherPurpose, setOtherPurpose] = useState(false);
  /** The saved draft. On the new page it is created by "Save draft". */
  const [draft, setDraft] = useState<Application | undefined>(existing);
  const [fetchedQuote, setQuote] = useState<Quote | null>(null);
  /** F3: the scan running now, and the plain message when the document reader failed (the draft is unchanged). */
  const [scanning, setScanning] = useState<ScanDocument | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [quoteErr, setQuoteErr] = useState(false);

  // F5: personal loan or home loan; an existing draft keeps the product it was created with.
  const [productId, setProductId] = useState(existing?.productId ?? '');
  const product = products.find((p) => p.id === (draft?.productId ?? productId)) ?? products.find((p) => p.code === 'PL') ?? products[0];
  // The product's limits reach the resolver through react-hook-form's `context`, refreshed on every render.
  const limits: ProductLimits = product ?? { minAmountCentavos: 0, maxAmountCentavos: Number.MAX_SAFE_INTEGER, minTenorMonths: 1, maxTenorMonths: 1200 };
  const form = useForm<ApplicationValues, ProductLimits, ApplicationOutput>({
    // Check each field as it is typed (Andrei, 29 Nov), not only on Save draft or Next.
    mode: 'onChange', reValidateMode: 'onChange', shouldFocusError: true, context: limits,
    resolver: contextZodResolver((p: ProductLimits) => applicationSchema(p, 'draft')),
    defaultValues: {
      applicantId: existing?.applicantId ?? '',
      amount: existing ? centavosToPesosInput(existing.requestedAmountCentavos) : '',
      tenor: existing?.requestedTenorMonths ? String(existing.requestedTenorMonths) : '',
      purpose: existing?.purpose ?? '',
      ...(Object.fromEntries(CONSENTS.map((c) => [c.field, !!existing?.[c.column]])) as Record<ConsentField, boolean>),
    },
  });
  const { errors } = form.formState;
  const [applicantId, amount, tenor, purpose] = useWatch({ control: form.control, name: ['applicantId', 'amount', 'tenor', 'purpose'] });

  useEffect(() => {
    Promise.all([api<Applicant[]>('/catalog/applicants'), api<Product[]>('/catalog/products')])
      .then(([a, p]) => { setApplicants(a); setProducts(p); })
      .catch((e) => { setBanner(applyServerErrors(form, e)); });
  }, [form]);

  const applicant = applicants.find((a) => a.id === applicantId);
  const purposeIsOther = otherPurpose || (!!purpose && !(PURPOSE_OPTIONS as readonly string[]).includes(purpose));
  const amountCentavos = amount ? pesosToCentavos(amount) : null;
  const tenorN = /^\d+$/.test(tenor ?? '') ? Number(tenor) : null;

  // Loan calculator: core's figures (grade C for a personal loan, the fixed annual rate for a home loan), refreshed as the terms change.
  // A quote is shown only while the terms are within the product, so invalid terms hide it without resetting state.
  const termsValid = !!product && amountCentavos !== null && tenorN !== null
    && amountCentavos >= product.minAmountCentavos && amountCentavos <= product.maxAmountCentavos
    && tenorN >= product.minTenorMonths && tenorN <= product.maxTenorMonths;
  const quote = termsValid ? fetchedQuote : null;
  useEffect(() => {
    if (!termsValid) return;
    const t = setTimeout(() => {
      api<Quote>(`/catalog/quote?amountCentavos=${amountCentavos}&tenorMonths=${tenorN}&productCode=${product?.code ?? 'PL'}`).then((q) => { setQuote(q); setQuoteErr(false); }).catch(() => { setQuote(null); setQuoteErr(true); });
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch only when the terms or the product change
  }, [amountCentavos, tenorN, product?.code]);

  /**
   * The request body. A draft save leaves the consents out, so consents already recorded stay as they are (the API only
   * changes a consent on an explicit true or false, so no consent is withdrawn); submit sends all three as ticked.
   */
  const payload = (v: ApplicationOutput, withConsents: boolean) => ({
    ...(v.amount !== null ? { requestedAmountCentavos: v.amount } : {}),
    ...(v.tenor !== null ? { requestedTenorMonths: v.tenor } : {}),
    ...(v.purpose ? { purpose: v.purpose } : {}),
    ...(withConsents ? { consentCreditCheck: v.consentCreditCheck, consentDataProcessing: v.consentDataProcessing, consentTerms: v.consentTerms } : {}),
  });

  /** The customer already has an open application: shown as a dialog that opens it, not as a red banner. */
  const isDuplicate = (e: unknown) => e instanceof ApiError && e.code === 'DUPLICATE_APPLICATION';
  const fail = (e: unknown) => {
    if (e instanceof ApiError && isDuplicate(e)) {
      setBanner(null);
      setConflict({ id: String(e.body.existingApplicationId), ref: String(e.body.existingRef), name: applicant?.fullName ?? 'This customer', message: e.message });
      return;
    }
    setBanner(applyServerErrors(form, e, FIELD_MAP));
    toast.error(e);
  };

  /**
   * On choosing a customer: fill amount, tenor and purpose from their seeded demo request (spec
   * assisted-application-stepper "Picking a customer fills the seeded request"); the officer may change them. A customer
   * with no demo hint leaves the request as it was. The picker is locked on a saved draft, so a reopened draft keeps its
   * saved values. If the case list shows an open application for them, ask before going further.
   */
  const chooseCustomer = (id: string) => {
    const open = (openList ?? []).find((x) => x.applicantId === id && !CLOSED.includes(x.status) && x.id !== draft?.id);
    const who = applicants.find((a) => a.id === id);
    const req = who ? demoRequest(who) : null;
    if (req && !draft) {
      // F5: a seeded request at or above the home loan minimum (Carlo Mendoza) is a home loan; others a personal loan.
      const hl = products.find((p) => p.code === 'HL');
      const pl = products.find((p) => p.code === 'PL');
      const pick = hl && who?.demoHint && who.demoHint.amountCentavos >= hl.minAmountCentavos ? hl : pl;
      if (pick) setProductId(pick.id);
      setOtherPurpose(!!req.purpose && !(PURPOSE_OPTIONS as readonly string[]).includes(req.purpose));
      form.setValue('amount', req.amount);
      form.setValue('tenor', req.tenor);
      form.setValue('purpose', req.purpose, { shouldValidate: true });
      // Validate amount and tenor after the render that applies the picked product's limits (as the Product select does),
      // or a home loan request is checked against the personal loan limits.
      setTimeout(() => void form.trigger(['amount', 'tenor']), 0);
    }
    // Open the dialog after the list has closed, so the Enter that picked the customer cannot also press a dialog button.
    if (open && who) setTimeout(() => setConflict({ id: open.id, ref: open.ref, name: who.fullName, message: `${who.fullName} already has an open ${open.product?.name ?? 'personal loan'} application (${open.ref}).` }), 150);
  };

  const save = async (v: ApplicationOutput, notify = true, withConsents = false): Promise<Application | null> => {
    setBusy(true);
    setBanner(null);
    try {
      const app = draft
        ? await api<Application>(`/applications/${draft.id}`, { method: 'PATCH', body: payload(v, withConsents) })
        : await api<Application>('/applications', { method: 'POST', body: { applicantId: v.applicantId, productId: product?.id, ...payload(v, withConsents) } });
      setDraft(app);
      if (notify) { toast.success('Draft saved', app.ref); onSaved(app); }
      return app;
    } catch (e) {
      fail(e);
      return null;
    } finally {
      setBusy(false);
    }
  };

  /**
   * F3 (spec branch-assisted-capture): scan the ID or payslip with the simulated document reader. The API scans only a
   * saved draft, so a new application is saved first (no redirect). An outage or timeout changes nothing on the draft.
   */
  const scan = async (document: ScanDocument) => {
    setScanError(null);
    let d = draft;
    if (!d) {
      const parsed = applicationSchema(limits, 'draft').safeParse(form.getValues());
      if (!parsed.success) { setStep('customer'); return; }
      d = (await save(parsed.data, false)) ?? undefined;
      if (!d) return;
    }
    setScanning(document);
    try {
      const res = await api<{ application: Application }>(`/applications/${d.id}/scan`, { method: 'POST', body: { document } });
      setDraft(res.application);
      toast.success(document === 'PAYSLIP' ? 'Payslip scanned' : 'ID scanned', 'Read by the document reader (simulated).');
    } catch (e) {
      const text = scanFailureText(e);
      if (text) setScanError(text);
      else fail(e);
    } finally {
      setScanning(null);
    }
  };

  /** F3: the officer's income choice after a payslip mismatch. The API checks the mismatch again and logs the choice. */
  const chooseIncome = async (incomeChoice: 'VERIFIED' | 'DECLARED') => {
    if (!draft) return;
    setBusy(true);
    setBanner(null);
    try {
      setDraft(await api<Application>(`/applications/${draft.id}`, { method: 'PATCH', body: { incomeChoice } }));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  };

  const stepIndex = STEPS.findIndex(([k]) => k === step);

  /** Next: check only this step's fields (submit rules), show their messages, and move on only when they pass. */
  const goNext = () => {
    form.clearErrors(stepFields(step));
    const errs = Object.entries(stepErrors(form.getValues(), limits, step));
    if (errs.length) {
      for (const [f, message] of errs) form.setError(f as never, { type: 'step', message });
      focusFirstInvalid();
      return;
    }
    setStep(STEPS[stepIndex + 1][0]);
  };
  const goBack = () => setStep(STEPS[stepIndex - 1][0]);

  /** Save draft from any step: needs a customer, and any terms typed must be valid; never sends the consents. */
  const saveDraft = form.handleSubmit((v) => void save(v), () => focusFirstInvalid());

  /** Submit on Preview: open the consent confirmation. Nothing is sent yet. */
  const openConsent = () => { setConsentError(null); setConsentOpen(true); };

  /** Confirm in the consent dialog: all three consents, then save with them and submit. */
  const submit = async () => {
    const values = form.getValues();
    if (!consentsComplete(values)) { setConsentError(CONSENTS_MESSAGE); return; }
    const parsed = applicationSchema(limits, 'submit').safeParse(values);
    if (!parsed.success) { setConsentOpen(false); setStep('request'); return; }
    const app = await save(parsed.data, false, true);
    if (!app) { setConsentOpen(false); return; }
    setBusy(true);
    try {
      await api(`/applications/${app.id}/submit`, { method: 'POST' });
      toast.success('Application submitted', `${app.ref}: the credit decision has run.`);
      onSubmitted(app.id);
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      setConsentOpen(false);
    }
  };

  // No estimate while the terms are outside the product: a figure for PHP 300 billion would only mislead.
  // A home loan has one fixed annual rate; only the personal loan is priced by grade.
  const pricing = pricingPhrase(product);
  const install = !termsValid ? null : quote ? quote.regularInstallmentCentavos : product?.indicativeRateBpMonthly != null ? regularInstallment(amountCentavos!, product.indicativeRateBpMonthly, tenorN!) : null;
  const declared = applicant?.declaredMonthlyIncomeCentavos ?? 0;
  const scans = draft?.documentScans ?? null;
  const gap = payslipGap(scans?.PAYSLIP?.incomeCentavos, declared);
  /** Submit waits for a choice while the payslip shows a mismatch (the API refuses it too). */
  const needsChoice = !!gap?.mismatch && !draft?.incomeChoice;
  const name = applicant ? nameParts(applicant) : null;
  /** Read-only facts from core, shown as text: they are not inputs, so nothing looks editable or takes focus. */
  const ro = (label: string, value: React.ReactNode, mono = false) => (
    <div className="ro"><span className="ro-l">{label}</span><span className={mono ? 'ro-v mono' : 'ro-v'}>{value}</span></div>
  );
  const customer = (
    <Card className="wizard-step" title="Customer" tag="Read from core banking (simulated)">
      {/* Picker on top, core banking details full width below it, so the details fill the card (Andrei's review). */}
      <div className="cust-stack">
        <div className="cust-top">
          <Field label="Existing customer" required error={errors.applicantId?.message}>
            <Controller control={form.control} name="applicantId" render={({ field }) => (
              <Combobox value={field.value} onValueChange={(v) => { field.onChange(v); chooseCustomer(v); }} disabled={!!draft} invalid={!!errors.applicantId} placeholder="Select customer..." aria-label="Existing customer"
                searchPlaceholder="Search name, Customer ID or CIF" filter={matchesCustomer}
                emptyText={(q) => (q ? `No customer matches "${q}"` : 'No customers to show')}
                options={byLastName(applicants).map((a) => [a.id, pickerLabel(a), a])} />
            )} />
          </Field>
          {applicant && name && (
            <div className="cust-head">
              <span className="cust-av" aria-hidden="true">{(name.first[0] ?? '') + (name.last[0] ?? '')}</span>
              <div className="grow">
                <b>{applicant.fullName}</b>
                <small className="mono muted">{applicant.ref} · {applicant.cif ?? 'New to bank'}</small>
                <small className="muted">{applicant.cif ? (applicant.salaryCreditingCustomer ? 'Salary credited to a Kalinaw account' : 'No salary crediting') : 'New to bank: no deposit history'}</small>
              </div>
            </div>
          )}
        </div>
        <div className="cust-data">
          {applicant && name ? (
            <>
              <p className="side-t"><span className="corelbl">Read live from core banking</span></p>
              <div className="ro-grid mb-0">
                {ro('Last name', name.last)}
                {ro('First name', name.first || '-')}
                {ro('Middle name', name.middle ?? <span className="muted">Not on record</span>)}
                {ro('Customer ID', applicant.ref, true)}
                {ro('Customer reference (CIF)', applicant.cif ?? 'New to bank', !!applicant.cif)}
                {ro('Birth date', `${longDate(applicant.birthDate)} (${ageOf(applicant.birthDate)} years old)`)}
                {ro('Employer', `${applicant.employer}, ${applicant.employmentYears} years`)}
                {ro('Declared monthly income', php(declared), true)}
                {ro('Monthly obligations', php(applicant.monthlyObligationsCentavos), true)}
              </div>
              {applicant.demoHint && (
                <p className="note mt-3 mb-0"><span><b>Demo scenario:</b> {applicant.demoHint.expected}</span></p>
              )}
            </>
          ) : (
            <EmptyState title="No customer chosen yet">Pick a customer to load their details from core banking.</EmptyState>
          )}
        </div>
      </div>
    </Card>
  );

  const request = (
    <Card className="wizard-step" title="Loan request">
      <div className="form-split">
        <div>
          {/* F5: personal loan or secured home loan. A saved draft keeps its product, so the field is fixed there. */}
          <Field label="Product" hint={product?.secured ? `Secured: collateral and credit committee, ${rateOf(product)} fixed` : undefined}>
            {draft || products.length < 2
              ? <Input value={product?.name ?? ''} disabled readOnly tabIndex={-1} aria-label="Product" className="pointer-events-none" />
              : <Select value={product?.id ?? ''} onValueChange={(id) => { setProductId(id); setTimeout(() => void form.trigger(['amount', 'tenor']), 0); }} aria-label="Product"
                  options={products.map((p): [string, string] => [p.id, p.name])} />}
          </Field>
          <Field label="Purpose" required error={purposeIsOther ? undefined : errors.purpose?.message}>
            <Select value={purposeIsOther ? PURPOSE_OTHER : purpose ?? ''} invalid={!purposeIsOther && !!errors.purpose} placeholder="Choose purpose..." aria-label="Purpose"
              options={[...PURPOSE_OPTIONS, PURPOSE_OTHER].map((p): [string, string] => [p, p])}
              onValueChange={(v) => {
                setOtherPurpose(v === PURPOSE_OTHER);
                form.setValue('purpose', v === PURPOSE_OTHER ? '' : v, { shouldValidate: !!errors.purpose });
              }} />
          </Field>
          {purposeIsOther && (
            <Field label="Describe the purpose" required error={errors.purpose?.message}>
              <Input placeholder="e.g. Solar panels" maxLength={200} aria-invalid={!!errors.purpose || undefined} {...form.register('purpose')} />
            </Field>
          )}
          <div className="frow">
            <Field label="Amount (₱)" required error={errors.amount?.message} hint={product ? `${php(product.minAmountCentavos).replace('.00', '')} to ${php(product.maxAmountCentavos).replace('.00', '')}` : undefined}>
              <MoneyInput placeholder="300,000" aria-invalid={!!errors.amount || undefined} {...form.register('amount')} />
            </Field>
            <Field label="Tenor (months)" required error={errors.tenor?.message} hint={product ? `${product.minTenorMonths} to ${product.maxTenorMonths} months` : undefined}>
              <Input inputMode="numeric" placeholder="24" aria-invalid={!!errors.tenor || undefined} {...form.register('tenor')} />
            </Field>
          </div>
        </div>
        <section className="side est" aria-label="Repayment estimate">
          <p className="lbl">Indicative monthly repayment {quote && <SimTag />}</p>
          <p className="est-amt">{install !== null ? php(install) : '-'}</p>
          <p className="est-note">
            {!termsValid
              ? (product ? `Enter an amount from ${pesos0(product.minAmountCentavos)} to ${pesos0(product.maxAmountCentavos)} and a tenor of ${product.minTenorMonths} to ${product.maxTenorMonths} months to see it.` : 'Loading the product limits...')
              : quote ? `Calculated by core banking ${pricing}.` : quoteErr ? 'Estimate: core banking is not responding. Final figures come from core with the offer.' : `Estimate ${pricing}.`}
          </p>
          <Kv tight items={[
            ['Loan amount', amountCentavos !== null ? php(amountCentavos) : '-'],
            ['Tenor', tenorN !== null ? `${tenorN} months` : '-'],
            ['Purpose', purpose || '-'],
            ['Customer', applicant ? listName(applicant) : '-'],
            ['Declared monthly income', applicant ? php(declared) : '-'],
            ['Monthly obligations', applicant ? php(applicant.monthlyObligationsCentavos) : '-'],
          ]} />
        </section>
      </div>
    </Card>
  );

  const scanBtn = (document: ScanDocument, label: string, done: boolean) => (
    <Button size="sm" variant="secondary" disabled={busy || scanning !== null || !applicantId} aria-busy={scanning === document || undefined} onClick={() => void scan(document)}>
      {scanning === document ? 'Reading...' : done ? `Scan ${label} again` : `Scan ${label}`}
    </Button>
  );
  const documents = (
    <Card title="Documents" tag={<><SimTag /> document reader</>}>
      <div className="pv-grid">
        <div>
          <p className="lbl">Government ID</p>
          {scans?.GOVERNMENT_ID ? <Kv tight items={scans.GOVERNMENT_ID.fields.map((f): [string, string] => [f.name, f.value])} /> : <p className="muted mt-0">Not scanned.</p>}
          {scanBtn('GOVERNMENT_ID', 'ID', !!scans?.GOVERNMENT_ID)}
        </div>
        <div>
          <p className="lbl">Payslip</p>
          {scans?.PAYSLIP ? <Kv tight items={scans.PAYSLIP.fields.map((f): [string, string] => [f.name, f.value])} /> : <p className="muted mt-0">Not scanned. Without a payslip scan the decision uses the income on the customer record.</p>}
          {scanBtn('PAYSLIP', 'payslip', !!scans?.PAYSLIP)}
        </div>
      </div>
      {scanError && <Banner tone="bad" title="Document reader unavailable">{scanError}</Banner>}
      {gap?.mismatch && (
        <div className="trig mt-3" role="group" aria-label="Income mismatch">
          <div>
            <b>Income mismatch.</b> The payslip shows {php(gap.payslipCentavos)} but {php(declared)} was declared ({(gap.gapPermille / 10).toFixed(1)}% apart). Choose which income the decision uses before submitting.
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" variant={draft?.incomeChoice === 'VERIFIED' ? 'primary' : 'secondary'} aria-pressed={draft?.incomeChoice === 'VERIFIED'} disabled={busy} onClick={() => void chooseIncome('VERIFIED')}>Use payslip income</Button>
              <Button size="sm" variant={draft?.incomeChoice === 'DECLARED' ? 'primary' : 'secondary'} aria-pressed={draft?.incomeChoice === 'DECLARED'} disabled={busy} onClick={() => void chooseIncome('DECLARED')}>Keep declared income</Button>
            </div>
            {draft?.incomeChoice === 'DECLARED' && <p className="muted mt-2 mb-0">The declared income is kept, so the case goes to an officer for review.</p>}
          </div>
        </div>
      )}
      {scans?.PAYSLIP && gap && !gap.mismatch && <p className="muted mt-3 mb-0">The payslip matches the declared income.</p>}
      {scans?.PAYSLIP && !gap && <p className="muted mt-3 mb-0">The income on the payslip could not be read. Nothing to confirm: the decision uses the income on the customer record.</p>}
    </Card>
  );

  const preview = (
    <div className="pv">
      <section className="card pv-hero" aria-label="Loan requested">
        <div>
          <p className="lbl">Loan requested</p>
          <p className="pv-amt">{amountCentavos !== null ? php(amountCentavos) : '-'}</p>
          <p className="muted m-0">{product?.name ?? 'Personal loan'} over {tenorN ?? '-'} months · {purpose || 'no purpose'}</p>
        </div>
        <div className="pv-inst">
          <p className="lbl">Indicative monthly repayment</p>
          <p className="pv-amt sm">{install !== null ? php(install) : '-'}</p>
          <p className="muted m-0 text-xs">{quote ? `From core, ${pricing}` : `Estimate ${pricing}`}. Final figures come with the offer.</p>
        </div>
      </section>
      <div className="pv-grid">
        <Card title="Customer" actions={<Button variant="ghost" size="sm" onClick={() => setStep('customer')}>Edit</Button>}>
          <Kv tight items={[
            ['Name', applicant ? listName(applicant) : '-'],
            ['Customer ID', <span key="id" className="mono">{applicant?.ref ?? '-'}</span>],
            ['Customer reference (CIF)', <span key="cif" className="mono">{applicant?.cif ?? 'New to bank'}</span>],
            ['Birth date', applicant ? `${longDate(applicant.birthDate)} (${ageOf(applicant.birthDate)})` : '-'],
            ['Employer', applicant ? `${applicant.employer}, ${applicant.employmentYears} years` : '-'],
          ]} />
        </Card>
        <Card title="Affordability inputs" actions={<Button variant="ghost" size="sm" onClick={() => setStep('request')}>Edit</Button>}>
          <Kv tight items={[
            ['Declared monthly income', applicant ? php(declared) : '-'],
            ['Monthly obligations', applicant ? php(applicant.monthlyObligationsCentavos) : '-'],
            ['Amount', amountCentavos !== null ? php(amountCentavos) : '-'],
            ['Tenor', tenorN !== null ? `${tenorN} months` : '-'],
            ['Purpose', purpose || '-'],
          ]} />
        </Card>
      </div>
      {documents}
      <div className="note">
        <span>Next: <b>Submit application</b> asks you to record the borrower&apos;s three consents, then runs the automated credit decision (simulated screening and bureau). The application cannot be edited after that.</span>
      </div>
    </div>
  );

  const consentsError = consentError ?? errors.root?.consents?.message;
  const consentList = (
    <div role="group" aria-label="Borrower consents">
      <p className="muted mt-0 mb-1.5 text-[13px]">Captured on the customer&apos;s behalf; signed consent form on file. All three are required to submit.</p>
      {CONSENTS.map((c) => (
        <Controller key={c.field} control={form.control} name={c.field} render={({ field }) => (
          <Checkbox checked={!!field.value} onCheckedChange={(v) => { field.onChange(v); setConsentError(null); }} label={<><b className="strong">{c.label}</b> <span className="muted">- {c.detail}</span></>} />
        )} />
      ))}
      {consentsError && <p className="text-xs font-semibold text-destructive mt-1.5 mb-0" role="alert">{consentsError}</p>}
    </div>
  );

  return (
    <>
      {/* A done or current step opens from the indicator, values kept (one form instance); later steps only by Next (D6). */}
      <Stepper steps={STEPS.map(([, label]) => label)} current={stepIndex} disabled={busy}
        canOpen={(i) => canOpenStep(STEPS[i][0], step)} onOpen={(i) => { if (canOpenStep(STEPS[i][0], step)) setStep(STEPS[i][0]); }} />
      {/* The action bar is docked at the bottom of the window (the wizard fills the height; sticky on a tall step). */}
      <div className="wizard">
        <div className="wizard-body">
          {step === 'customer' && customer}
          {step === 'request' && request}
          {step === 'preview' && preview}
          {banner && (
            <Banner tone="bad" title={banner.title}>
              {banner.message && <div>{banner.message}</div>}
              {banner.fieldErrors.length > 0 && <ul className="mt-1 mb-0 pl-[18px]">{banner.fieldErrors.map((m, i) => <li key={i}>{m}</li>)}</ul>}
            </Banner>
          )}
        </div>
        <div className="step-nav">
          {stepIndex > 0 && <Button variant="secondary" onClick={goBack} disabled={busy}>Back</Button>}
          <span className="grow" />
          <Button variant="ghost" disabled={busy || !product} onClick={saveDraft}>Save draft</Button>
          {step === 'preview'
            ? <Button variant="accent" disabled={busy || !product || needsChoice} title={needsChoice ? 'Choose which income to use first' : undefined} onClick={openConsent}>Submit application</Button>
            : <Button disabled={!product} onClick={goNext}>Next</Button>}
        </div>
      </div>
      {conflict && (
        <ConfirmDialog open title="Application already open" description={conflict.message}
          confirmLabel={`Open ${conflict.ref}`} cancelLabel="Choose another customer"
          summary={[['Customer', conflict.name], ['Open application', conflict.ref]]}
          onConfirm={() => router.push(`/cases/${conflict.id}`)}
          onCancel={() => { setConflict(null); if (!draft) { form.setValue('applicantId', ''); setStep('customer'); } }}>
          <p className="muted m-0">A customer can have one open application per product. Open it to continue there, or choose another customer.</p>
        </ConfirmDialog>
      )}
      <ConfirmDialog open={consentOpen} title="Record consent and submit?" confirmLabel="Submit application" busy={busy} onConfirm={submit} onCancel={() => { setConsentOpen(false); setConsentError(null); }}
        summary={[['Applicant', applicant?.fullName ?? '-'], ['Amount', amountCentavos !== null ? php(amountCentavos) : '-'], ['Tenor', tenorN !== null ? `${tenorN} months` : '-'], ['Outcome', 'Automated credit decision']]}>
        {consentList}
      </ConfirmDialog>
    </>
  );
}
