import { MigrationInterface, QueryRunner } from "typeorm";

/** The whole schema for the required slice (F1, F2 and the failure case). */
export class Init1795777474602 implements MigrationInterface {
    name = 'Init1795777474602'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "applicants" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ref" character varying NOT NULL, "full_name" character varying NOT NULL, "cif" character varying, "birth_date" date NOT NULL, "employer" character varying NOT NULL, "employment_years" integer NOT NULL, "declared_monthly_income_centavos" bigint NOT NULL, "verified_monthly_income_centavos" bigint, "monthly_obligations_centavos" bigint NOT NULL, "existing_default" boolean NOT NULL DEFAULT false, "salary_crediting_customer" boolean NOT NULL DEFAULT false, "bureau_profile_key" character varying NOT NULL, "demo_hint" jsonb, CONSTRAINT "UQ_7b89353a80c9adb05a30e7aed62" UNIQUE ("ref"), CONSTRAINT "PK_c02ec3c46124479ce758ca50943" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "products" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "code" character varying NOT NULL, "name" character varying NOT NULL, "min_amount_centavos" bigint NOT NULL, "max_amount_centavos" bigint NOT NULL, "min_tenor_months" integer NOT NULL, "max_tenor_months" integer NOT NULL, "auto_approve_limit_centavos" bigint NOT NULL, "active_rule_set_version" character varying NOT NULL, "version" character varying NOT NULL, CONSTRAINT "UQ_7cfc24d6c24f0ec91294003d6b8" UNIQUE ("code"), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "applications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "ref" character varying NOT NULL, "applicant_id" uuid NOT NULL, "product_id" uuid NOT NULL, "requested_amount_centavos" bigint, "requested_tenor_months" integer, "purpose" character varying, "status" character varying NOT NULL DEFAULT 'DRAFT', "status_changed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "channel" character varying NOT NULL DEFAULT 'BRANCH', "info_request" jsonb, "statement_analysis" jsonb, "approved_amount_centavos" bigint, "approved_tenor_months" integer, "approved_rate_bp_monthly" integer, "rule_set_version" character varying, "consent_credit_check_at" TIMESTAMP WITH TIME ZONE, "consent_data_processing_at" TIMESTAMP WITH TIME ZONE, "consent_terms_at" TIMESTAMP WITH TIME ZONE, "consent_given_at" TIMESTAMP WITH TIME ZONE, "consent_terms_version" character varying, "consent_channel" character varying, "created_by_id" uuid NOT NULL, "submitted_at" TIMESTAMP WITH TIME ZONE, "recommended_at" TIMESTAMP WITH TIME ZONE, "approved_at" TIMESTAMP WITH TIME ZONE, "version" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_3b3b026b92065fd2771cc86ed2c" UNIQUE ("ref"), CONSTRAINT "PK_938c0a27255637bde919591888f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "name" character varying NOT NULL, "role" character varying NOT NULL, "authority_limit_centavos" bigint, "password_hash" character varying NOT NULL, CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "case_activities" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "actor_id" uuid, "actor_name" character varying NOT NULL, "actor_role" character varying NOT NULL, "action" character varying NOT NULL, "from_status" character varying, "to_status" character varying, "details" jsonb NOT NULL DEFAULT '{}', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0685ffb4206982b7efabbc8c18d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_f518df4535eb677682af21f712" ON "case_activities" ("application_id", "created_at") `);
        await queryRunner.query(`CREATE TABLE "bookings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "booking_key" character varying NOT NULL, "prepared_by_id" uuid NOT NULL, "checked_by_id" uuid, "status" character varying NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "last_error" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_bc82c6e0f87a257a2337fb9ef9b" UNIQUE ("application_id"), CONSTRAINT "UQ_d8ef4a68149ee211db8a949e3c4" UNIQUE ("booking_key"), CONSTRAINT "CHK_4788903c1bd4a582f1a033dd8b" CHECK ("checked_by_id" IS NULL OR "checked_by_id" <> "prepared_by_id"), CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "disbursements" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "loan_account_id" uuid NOT NULL, "amount_centavos" bigint NOT NULL, "external_reference" character varying NOT NULL, "destination" character varying NOT NULL, "disbursed_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_a57d3d6d6b829947a0fcb7859fd" UNIQUE ("loan_account_id"), CONSTRAINT "UQ_641fde2de95632e468e1430f1ea" UNIQUE ("external_reference"), CONSTRAINT "PK_2f9ea0e5b8382113aaa3e51cdfa" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "idempotency_keys" ("key" character varying NOT NULL, "scope" character varying NOT NULL, "request_hash" character varying NOT NULL, "response_status" integer NOT NULL, "response" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0afd83cbf08c9d12089a9bffc5e" PRIMARY KEY ("key"))`);
        await queryRunner.query(`CREATE TABLE "loan_accounts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "core_reference" character varying NOT NULL, "principal_centavos" bigint NOT NULL, "total_interest_centavos" bigint NOT NULL, "rate_bp_monthly" integer NOT NULL, "tenor_months" integer NOT NULL, "booking_date" date NOT NULL, "booked_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "UQ_ce4b1d900321b4a907d35c89944" UNIQUE ("application_id"), CONSTRAINT "UQ_68550b22d61eaff5d50ff8ff072" UNIQUE ("core_reference"), CONSTRAINT "PK_1ddb3a7fc4a8e9ed847465f1b5b" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "repayment_schedule" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "loan_account_id" uuid NOT NULL, "installment_no" integer NOT NULL, "due_date" date NOT NULL, "principal_centavos" bigint NOT NULL, "interest_centavos" bigint NOT NULL, "total_centavos" bigint NOT NULL, CONSTRAINT "PK_355bf1aef675ee19f9cf6e602fe" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_ce647f59c1ce74ddafaa74ebb0" ON "repayment_schedule" ("loan_account_id", "installment_no") `);
        await queryRunner.query(`CREATE TABLE "approvals" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "recommendation_id" uuid NOT NULL, "approver_id" uuid NOT NULL, "action" character varying NOT NULL, "amount_centavos" bigint, "limit_at_time_centavos" bigint, "note" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_690417aaefa84d18b1a59e2a499" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "decision_records" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "sequence" integer NOT NULL, "rule_set_version" character varying NOT NULL, "engine_version" character varying NOT NULL, "outcome" character varying NOT NULL, "score" integer, "grade" character varying, "inputs" jsonb NOT NULL, "result" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5c4228e4d0688e350f0b43858e9" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_68590c171129dc62cb0310d509" ON "decision_records" ("application_id", "sequence") `);
        await queryRunner.query(`CREATE TABLE "rule_sets" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "version" character varying NOT NULL, "config" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_966bb2c9a96070980edfc43e94c" UNIQUE ("version"), CONSTRAINT "PK_5fe503c220e68f5cd03bf887677" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "recommendations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "decision_record_id" uuid NOT NULL, "officer_id" uuid NOT NULL, "action" character varying NOT NULL, "amount_centavos" bigint, "tenor_months" integer, "is_override" boolean NOT NULL, "override_reason_code" character varying, "note" text, "active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_23a8d2db26db8cabb6ae9d6cd87" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "case_documents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "application_id" uuid NOT NULL, "kind" character varying NOT NULL, "title" character varying NOT NULL, "source" character varying NOT NULL, "content" text NOT NULL, "sha256" character varying NOT NULL, "signature_ref" character varying, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "seq" bigint GENERATED ALWAYS AS IDENTITY, CONSTRAINT "PK_9a2d2ceeefa232f683c414986ad" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "sim_core_loans" ("idempotency_key" character varying NOT NULL, "core_reference" character varying NOT NULL, "payload" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_30db3d34f8d0d7651f4c8a5e56c" UNIQUE ("core_reference"), CONSTRAINT "PK_b4a02e7157406265384a4a4ba52" PRIMARY KEY ("idempotency_key"))`);
        await queryRunner.query(`CREATE TABLE "sim_disbursements" ("idempotency_key" character varying NOT NULL, "external_reference" character varying NOT NULL, "payload" jsonb NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_0763d0127b1d96ca624a90b1776" UNIQUE ("external_reference"), CONSTRAINT "PK_d573eeeeeaf6c4ba227cbc4c1a2" PRIMARY KEY ("idempotency_key"))`);
        await queryRunner.query(`CREATE TABLE "simulator_settings" ("service" character varying NOT NULL, "mode" character varying NOT NULL DEFAULT 'normal', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_c0e551dcf1fe832b90479547ebf" PRIMARY KEY ("service"))`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "FK_194d0fca275b8661a56e486cb64" FOREIGN KEY ("applicant_id") REFERENCES "applicants"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "FK_d1f5762d35d7c077365b86fe968" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);

        // Hand-written parts TypeORM does not generate from the entities.
        await queryRunner.query(`CREATE SEQUENCE IF NOT EXISTS application_ref_seq START 1001`);
        await queryRunner.query(`ALTER TABLE "applications" ADD CONSTRAINT "CHK_applications_channel" CHECK ("channel" IN ('BRANCH'))`);
        // Case document repository (PRD F1): one document per kind per case, insert-only (LND-DOC immutable storage).
        await queryRunner.query(`ALTER TABLE "case_documents" ADD CONSTRAINT "UQ_case_documents_kind" UNIQUE ("application_id", "kind")`);
        await queryRunner.query(`ALTER TABLE "case_documents" ADD CONSTRAINT "FK_case_documents_application" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE`);
        await queryRunner.query(`ALTER TABLE "case_documents" ADD CONSTRAINT "CHK_case_documents_source" CHECK ("source" IN ('GENERATED', 'BORROWER_UPLOAD'))`);
        await queryRunner.query(`CREATE INDEX "IDX_case_documents_app_seq" ON "case_documents" ("application_id", "created_at", "seq")`);
        await queryRunner.query(`CREATE FUNCTION case_documents_immutable() RETURNS trigger AS $$ BEGIN RAISE EXCEPTION 'case_documents rows are immutable'; END; $$ LANGUAGE plpgsql`);
        await queryRunner.query(`CREATE TRIGGER case_documents_no_update BEFORE UPDATE ON "case_documents" FOR EACH ROW EXECUTE FUNCTION case_documents_immutable()`);
        await queryRunner.query(`CREATE TRIGGER case_documents_no_delete BEFORE DELETE ON "case_documents" FOR EACH ROW EXECUTE FUNCTION case_documents_immutable()`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TRIGGER IF EXISTS case_documents_no_delete ON "case_documents"`);
        await queryRunner.query(`DROP TRIGGER IF EXISTS case_documents_no_update ON "case_documents"`);
        await queryRunner.query(`DROP FUNCTION IF EXISTS case_documents_immutable()`);
        await queryRunner.query(`DROP SEQUENCE IF EXISTS application_ref_seq`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_d1f5762d35d7c077365b86fe968"`);
        await queryRunner.query(`ALTER TABLE "applications" DROP CONSTRAINT "FK_194d0fca275b8661a56e486cb64"`);
        await queryRunner.query(`DROP TABLE "simulator_settings"`);
        await queryRunner.query(`DROP TABLE "sim_disbursements"`);
        await queryRunner.query(`DROP TABLE "sim_core_loans"`);
        await queryRunner.query(`DROP TABLE "case_documents"`);
        await queryRunner.query(`DROP TABLE "recommendations"`);
        await queryRunner.query(`DROP TABLE "rule_sets"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_68590c171129dc62cb0310d509"`);
        await queryRunner.query(`DROP TABLE "decision_records"`);
        await queryRunner.query(`DROP TABLE "approvals"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_ce647f59c1ce74ddafaa74ebb0"`);
        await queryRunner.query(`DROP TABLE "repayment_schedule"`);
        await queryRunner.query(`DROP TABLE "loan_accounts"`);
        await queryRunner.query(`DROP TABLE "idempotency_keys"`);
        await queryRunner.query(`DROP TABLE "disbursements"`);
        await queryRunner.query(`DROP TABLE "bookings"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f518df4535eb677682af21f712"`);
        await queryRunner.query(`DROP TABLE "case_activities"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TABLE "applications"`);
        await queryRunner.query(`DROP TABLE "products"`);
        await queryRunner.query(`DROP TABLE "applicants"`);
    }

}
