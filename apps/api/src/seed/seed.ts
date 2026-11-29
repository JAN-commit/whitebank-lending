import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { User, Applicant, Product, RuleSet } from '@whitebank/base';
import { ACTIVE_RULE_SET, RULE_SETS } from '@whitebank/decision';
import { SIMULATED_SERVICES, SimulatorSetting } from '../simulators/simulator-setting.entity';
import { DEMO_PASSWORD, SEED_APPLICANTS, SEED_PRODUCT, SEED_USERS } from '@whitebank/fixtures';

/** Idempotent: safe to run on every boot. Upserts reference data; never touches applications. */
export async function seed(ds: DataSource): Promise<void> {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 8);
  await ds.getRepository(User).upsert(
    SEED_USERS.map((u) => ({ ...u, passwordHash: hash })),
    ['email'],
  );
  // Insert only: a published rule set is immutable, so a boot never rewrites an existing version.
  await ds.getRepository(RuleSet).createQueryBuilder().insert().values(RULE_SETS.map((rs) => ({ version: rs.version, config: rs }))).orIgnore().execute();
  await ds.getRepository(Product).upsert([{ ...SEED_PRODUCT, activeRuleSetVersion: ACTIVE_RULE_SET.version }], ['code']);
  await ds.getRepository(Applicant).upsert(
    SEED_APPLICANTS.map(({ demo, ...a }) => ({ ...a, demoHint: demo })),
    ['ref'],
  );
  const settings = ds.getRepository(SimulatorSetting);
  for (const service of SIMULATED_SERVICES) {
    if (!(await settings.findOneBy({ service }))) await settings.insert({ service, mode: 'normal' });
  }
}

/** Test/demo helper: wipes all case data and simulator state, removes users and applicants no longer seeded, then re-seeds. */
export async function resetAndSeed(ds: DataSource): Promise<void> {
  await ds.query(`TRUNCATE TABLE case_documents, case_activities, approvals, recommendations, decision_records, repayment_schedule,
    disbursements, loan_accounts, bookings, idempotency_keys, sim_core_loans, sim_disbursements, applications,
    simulator_settings, rule_sets
    RESTART IDENTITY CASCADE`);
  // Case data is gone, so users and applicants dropped from the seed can be removed without breaking a reference.
  await ds.query(`DELETE FROM users WHERE email <> ALL($1::text[])`, [SEED_USERS.map((u) => u.email)]);
  await ds.query(`DELETE FROM applicants WHERE ref <> ALL($1::text[])`, [SEED_APPLICANTS.map((a) => a.ref)]);
  await seed(ds);
}
