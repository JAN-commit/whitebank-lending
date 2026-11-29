import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Last, first and middle name as core keeps them, so the new application screen shows them as recorded instead of
 * guessing from `full_name` (revamp-ui, Andrei's review). Nullable: `full_name` stays the display name everywhere else.
 */
export class ApplicantNameParts1796025600000 implements MigrationInterface {
  name = 'ApplicantNameParts1796025600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "applicants" ADD "first_name" character varying`);
    await queryRunner.query(`ALTER TABLE "applicants" ADD "middle_name" character varying`);
    await queryRunner.query(`ALTER TABLE "applicants" ADD "last_name" character varying`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "applicants" DROP COLUMN "last_name"`);
    await queryRunner.query(`ALTER TABLE "applicants" DROP COLUMN "middle_name"`);
    await queryRunner.query(`ALTER TABLE "applicants" DROP COLUMN "first_name"`);
  }
}
