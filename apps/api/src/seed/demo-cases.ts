import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { pesos } from '@whitebank/shared';
import { DEMO_CASES, DEMO_PASSWORD, SEED_APPLICANTS, type DemoCase, type DemoUser } from '@whitebank/fixtures';
import { AppModule } from '../app.module';

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any -- API responses, read by field name only
const CONSENTS = { consentCreditCheck: true, consentDataProcessing: true, consentTerms: true };

/**
 * Creates the demo cases in DEMO_CASES through the real API: an in-process copy of the app (same prefix and validation
 * as `main.ts`) on a free local port, called over HTTP as the demo users. Nothing is written to the database directly,
 * so decisions, maker-checker, authority limits and case activity rows are exactly what staff would get by hand.
 * Run after a reset: a customer with an open application cannot get a second one. Prints one line per case.
 */
export async function seedDemoCases(): Promise<void> {
  // Sign-in is rate limited per address; this run signs in several users from one address in a few seconds.
  Object.assign(process.env, { THROTTLE_LIMIT: '100000', THROTTLE_LOGIN_LIMIT: '100000' });
  const app = await NestFactory.create(AppModule, { logger: ['error'] });
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.listen(0, '127.0.0.1');
  const base = `${(await app.getUrl()).replace('[::1]', 'localhost')}/api`;

  const tokens: Partial<Record<DemoUser, string>> = {};
  const call = async (who: DemoUser, method: string, path: string, body?: object, headers: Record<string, string> = {}): Promise<Json> => {
    if (!tokens[who]) {
      const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: `${who}@whitebank.test`, password: DEMO_PASSWORD }) });
      if (!r.ok) throw new Error(`sign-in failed for ${who}: ${r.status}`);
      tokens[who] = ((await r.json()) as Json).accessToken;
    }
    const r = await fetch(`${base}${path}`, {
      method, headers: { authorization: `Bearer ${tokens[who]}`, 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined,
    });
    const json = (await r.json().catch(() => ({}))) as Json;
    // Status and code only: an API detail can name the customer (for example a duplicate application).
    if (!r.ok) throw new Error(`${method} ${path} as ${who}: ${r.status} ${json.code ?? ''}`.trim());
    return json;
  };
  // Only the tenant admin and the loan operations supervisor change simulators (spec simulator-control): Ella toggles.
  const simulate = (service: string, mode: 'normal' | 'outage') => call('ella.reyes', 'PUT', `/simulators/${service}`, { mode });

  const applicants: Json[] = await call('paolo.tan', 'GET', '/catalog/applicants') as never;
  const [product] = await call('paolo.tan', 'GET', '/catalog/products') as never as Json[];

  /** Drives one case to its stage; returns the final status. */
  const run = async (c: DemoCase): Promise<string> => {
    const seedA = SEED_APPLICANTS.find((a) => a.ref === c.ref)!;
    const applicant = applicants.find((a) => a.ref === c.ref)!;
    const officer: DemoUser = c.createdBy ?? 'paolo.tan';
    const draft = await call(officer, 'POST', '/applications', {
      applicantId: applicant.id, productId: product.id, purpose: seedA.demo.purpose,
      requestedAmountCentavos: seedA.demo.amountCentavos, requestedTenorMonths: seedA.demo.tenorMonths, ...(c.stage === 'DRAFT' ? {} : CONSENTS),
    });
    const id: string = draft.id;
    if (c.stage === 'DRAFT') return 'DRAFT';

    let d = await call(officer, 'POST', `/applications/${id}/submit`);
    const status = () => d.application.status as string;
    if (c.stage === 'DECIDED') return status();

    if (status() === 'REFERRED') {
      if (c.stage === 'INFO_REQUESTED') {
        d = await call('paolo.tan', 'POST', `/applications/${id}/info-request`, { documents: ['BANK_STATEMENTS_3M'], message: 'Please upload your last three months of bank statements.' });
        return status();
      }
      const rec = c.recommend ?? { action: 'APPROVE' as const };
      // An override reason is stored only when the recommendation differs from the engine's suggestion.
      d = await call('paolo.tan', 'POST', `/applications/${id}/recommendation`, {
        action: rec.action,
        amountCentavos: rec.amountPesos ? pesos(rec.amountPesos) : seedA.demo.amountCentavos,
        tenorMonths: rec.tenorMonths ?? seedA.demo.tenorMonths,
        overrideReasonCode: 'OVR_INCOME_VERIFIED', note: 'Payslips and bank statements on file support these terms.',
      });
      if (c.stage === 'RECOMMENDED') return status();
      d = await call('rina.aquino', 'POST', `/applications/${id}/approval`, { action: 'APPROVE', note: 'Within authority, documents reviewed.' });
    }
    if (status() !== 'APPROVED') throw new Error(`expected APPROVED before ${c.stage}, got ${status()}`);
    if (c.stage === 'APPROVED') return status();

    d = await call('paolo.tan', 'POST', `/applications/${id}/acceptance`);
    if (c.stage === 'READY_FOR_BOOKING') return status();

    d = await call(c.maker ?? 'marco.bautista', 'POST', `/applications/${id}/booking/prepare`);
    if (c.stage === 'BOOKING_PENDING_CHECK') return status();

    // Confirm books and pays out in one step; an outage on core banking or disbursement leaves an exception to retry.
    const outage = c.stage === 'BOOKING_FAILED' ? 'core_banking' : c.stage === 'BOOKED' ? 'disbursement' : null;
    if (outage) await simulate(outage, 'outage');
    try {
      await call(c.checker ?? 'ella.reyes', 'POST', `/applications/${id}/booking/confirm`, undefined, { 'Idempotency-Key': `demo-${c.ref}-${Date.now()}` });
    } catch (e) {
      if (!outage) throw e; // a failure is the point of an outage case
    } finally {
      if (outage) await simulate(outage, 'normal');
    }
    return (await call('paolo.tan', 'GET', `/applications/${id}`)).application.status;
  };

  let failed = 0;
  try {
    for (const c of DEMO_CASES) {
      try {
        const got = await run(c);
        const ok = got === c.stage || c.stage === 'DECIDED';
        if (!ok) failed++;
        // Customer refs (CUST-0xx) are synthetic seed keys, not names or contact details.
        console.log(`${ok ? 'ok  ' : 'DIFF'} ${c.ref} ${got.padEnd(22)} ${c.shows}${ok ? '' : ` (planned ${c.stage})`}`);
      } catch (e) {
        failed++;
        console.log(`FAIL ${c.ref} ${c.stage}: ${(e as Error).message}`);
      }
    }
  } finally {
    await app.close();
  }
  console.log(`Demo cases: ${DEMO_CASES.length - failed} of ${DEMO_CASES.length} as planned`);
}
