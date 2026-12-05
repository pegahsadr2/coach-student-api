import { MigrationInterface, QueryRunner } from "typeorm";

export class AddExamSoftDelete1796000000000
  implements MigrationInterface
{
  name = "AddExamSoftDelete1796000000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "exams"
      ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMP NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "exams"
      DROP COLUMN IF EXISTS "deleted_at"
    `);
  }
}
