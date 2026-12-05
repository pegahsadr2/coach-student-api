import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddExamCreator1795000100000
  implements MigrationInterface
{
  name = 'AddExamCreator1795000100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.exams
      ADD COLUMN IF NOT EXISTS created_by_coach_id INTEGER
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'exams_created_by_coach_id_fkey'
            AND conrelid = 'public.exams'::regclass
        ) THEN
          ALTER TABLE public.exams
          ADD CONSTRAINT exams_created_by_coach_id_fkey
          FOREIGN KEY (created_by_coach_id)
          REFERENCES public.coaches(id)
          ON DELETE SET NULL;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE public.exams
      DROP CONSTRAINT IF EXISTS exams_created_by_coach_id_fkey
    `);

    await queryRunner.query(`
      ALTER TABLE public.exams
      DROP COLUMN IF EXISTS created_by_coach_id
    `);
  }
}
