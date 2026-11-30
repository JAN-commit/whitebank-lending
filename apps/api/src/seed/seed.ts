import * as bcrypt from 'bcryptjs';
import { DataSource } from 'typeorm';
import { User, Applicant, Product, RuleSet } from '@whitebank/base';
import { ACTIVE_RULE_SET, HL_RS_1, RULE_SETS } from '@whitebank/decision';
import { SIMULATED_SERVICES, SimulatorSetting } from '../simulators/simulator-setting.entity';
import { DEMO_PASSWORD, SEED_APPLICANTS, SEED_HOME_LOAN, SEED_PRODUCT, SEED_USERS } from '@whitebank/fixtures';

/** Idempotent: safe to run on every boot. Upserts reference data; never touches applications. */
export async function seed(ds: DataSource): Promise<void> {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 8);
  await ds.getRepository(User).upsert(
    SEED_USERS.map((u) => ({ ...u, passwordHash: hash })),
    ['email'],
  );
  // Insert only: a published rule set is immutable, so a boot never rewrites an existing version.
  const rules = ds.getRepository(RuleSet);
  const publishedAt = new Date();
  await rules.createQueryBuilder().insert()
    .values([...RULE_SETS, HL_RS_1].map((rs) => ({ version: rs.version, config: rs, status: 'PUBLISHED' as const, publishedAt })))
    .orIgnore().execute();
  // F8: keep a personal loan version published through the maker-checker flow; only point at the seeded one otherwise.
  const products = ds.getRepository(Product);
  const current = await products.findOneBy({ code: SEED_PRODUCT.code });
  const keep = current && current.activeRuleSetVersion !== ACTIVE_RULE_SET.version
    && (await rules.findOneBy({ version: current.activeRuleSetVersion, status: 'PUBLISHED' }))
    && RULE_SETS.every((rs) => rs.version !== current.activeRuleSetVersion);
  await products.upsert([{ ...SEED_PRODUCT, activeRuleSetVersion: keep ? current.activeRuleSetVersion : ACTIVE_RULE_SET.version }], ['code']);
  await products.upsert([{ ...SEED_HOME_LOAN, activeRuleSetVersion: HL_RS_1.version }], ['code']);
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
    simulator_settings, rule_sets,
    aml_escalations, config_activities, intake_rows, intake_batches, committee_votes, collaterals,
    collection_activities, collection_contacts, collection_promises, recoveries, write_offs, restructures,
    collection_feed_runs, collection_accounts, collections_demo_clock, sim_core_servicing
    RESTART IDENTITY CASCADE`);
  // Rule sets are gone, so the personal loan points at the seeded version again, with automation back to LIVE.
  await ds.query(`UPDATE products SET automation_mode = 'LIVE', kill_switch = false, active_rule_set_version = $1 WHERE code = $2`, [ACTIVE_RULE_SET.version, SEED_PRODUCT.code]);
  await ds.query(`ALTER SEQUENCE collateral_ref_seq RESTART WITH 211`);
  // Case data is gone, so users and applicants dropped from the seed can be removed without breaking a reference.
  await ds.query(`DELETE FROM users WHERE email <> ALL($1::text[])`, [SEED_USERS.map((u) => u.email)]);
  await ds.query(`DELETE FROM applicants WHERE ref <> ALL($1::text[])`, [SEED_APPLICANTS.map((a) => a.ref)]);
  await seed(ds);
}
