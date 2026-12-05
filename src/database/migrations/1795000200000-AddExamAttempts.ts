import { MigrationInterface, QueryRunner } from "typeorm";

export class AddExamAttempts1795000200000 implements MigrationInterface {
  name = "AddExamAttempts1795000200000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Existing exam records remain legacy records.
    await queryRunner.query(`
      ALTER TABLE public.exams
      ADD COLUMN IF NOT EXISTS attempts_enabled BOOLEAN NOT NULL DEFAULT FALSE,
      ADD COLUMN IF NOT EXISTS max_practice_attempts INTEGER NOT NULL DEFAULT 3,
      ADD COLUMN IF NOT EXISTS max_official_attempts INTEGER NOT NULL DEFAULT 1
    `);

    // Protect the allowed maximum attempt values.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'exams_max_practice_attempts_check'
            AND conrelid = 'public.exams'::regclass
        ) THEN
          ALTER TABLE public.exams
          ADD CONSTRAINT exams_max_practice_attempts_check
          CHECK (max_practice_attempts >= 1);
        END IF;

        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint
          WHERE conname = 'exams_max_official_attempts_check'
            AND conrelid = 'public.exams'::regclass
        ) THEN
          ALTER TABLE public.exams
          ADD CONSTRAINT exams_max_official_attempts_check
          CHECK (max_official_attempts >= 1);
        END IF;
      END $$;
    `);

    // Create the independent attempt history table.
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS public.exam_attempts (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

        exam_id INTEGER NOT NULL
          REFERENCES public.exams(id)
          ON DELETE CASCADE,

        mode VARCHAR(10) NOT NULL
          CHECK (mode IN ('exam', 'practice')),

        attempt_number INTEGER NOT NULL
          CHECK (attempt_number >= 1),

        status VARCHAR(30) NOT NULL DEFAULT 'IN_PROGRESS'
          CHECK (
            status IN (
              'IN_PROGRESS',
              'AWAITING_STUDENT_REVIEW',
              'COMPLETED',
              'ABANDONED'
            )
          ),

        started_at TIMESTAMP WITHOUT TIME ZONE
          NOT NULL DEFAULT now(),

        finished_at TIMESTAMP WITHOUT TIME ZONE,

        base_score NUMERIC(8,2),

        duration_minutes INTEGER
          CHECK (
            duration_minutes IS NULL
            OR duration_minutes > 0
          ),

        total_score NUMERIC(8,2),

        CONSTRAINT uq_exam_attempts_exam_mode_number
          UNIQUE (exam_id, mode, attempt_number),

        CONSTRAINT uq_exam_attempts_id_exam
          UNIQUE (id, exam_id),

        CONSTRAINT chk_exam_attempts_practice_no_score
          CHECK (
            mode <> 'practice'
            OR total_score IS NULL
          )
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_exam_attempts_exam_mode
      ON public.exam_attempts (exam_id, mode)
    `);

    // Prevent two simultaneous active attempts of the same mode.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        uq_exam_attempts_one_active_per_mode
      ON public.exam_attempts (exam_id, mode)
      WHERE status IN (
        'IN_PROGRESS',
        'AWAITING_STUDENT_REVIEW'
      )
    `);

    // The existing error-review migration must run before this migration.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF to_regclass('public.exam_error_reviews') IS NULL THEN
          RAISE EXCEPTION
            'exam_error_reviews is missing. Run AddExamErrorReview first.';
        END IF;
      END $$;
    `);

    // Attach activities to a specific attempt.
    await queryRunner.query(`
      ALTER TABLE public.exam_activities
      ADD COLUMN IF NOT EXISTS attempt_id UUID
    `);

    // Attach error reviews to a specific attempt.
    await queryRunner.query(`
      ALTER TABLE public.exam_error_reviews
      ADD COLUMN IF NOT EXISTS attempt_id UUID
    `);

    // Attach official results to a specific attempt.
    await queryRunner.query(`
      ALTER TABLE public.exam_area_results
      ADD COLUMN IF NOT EXISTS attempt_id UUID
    `);

    // Ensure that an attempt belongs to the same exam as its detail rows.
    await queryRunner.query(`
      ALTER TABLE public.exam_activities
      ADD CONSTRAINT exam_activities_attempt_exam_fkey
      FOREIGN KEY (attempt_id, exam_id)
      REFERENCES public.exam_attempts (id, exam_id)
      ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE public.exam_error_reviews
      ADD CONSTRAINT exam_error_reviews_attempt_exam_fkey
      FOREIGN KEY (attempt_id, exam_id)
      REFERENCES public.exam_attempts (id, exam_id)
      ON DELETE CASCADE
    `);

    await queryRunner.query(`
      ALTER TABLE public.exam_area_results
      ADD CONSTRAINT exam_area_results_attempt_exam_fkey
      FOREIGN KEY (attempt_id, exam_id)
      REFERENCES public.exam_attempts (id, exam_id)
      ON DELETE CASCADE
    `);

    // Keep the old activity records indexed by exam.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_exam_activities_attempt_id
      ON public.exam_activities (attempt_id)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_exam_error_reviews_attempt_id
      ON public.exam_error_reviews (attempt_id)
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS idx_exam_area_results_attempt_id
      ON public.exam_area_results (attempt_id)
    `);

    // Replace the old result uniqueness rule with separate rules
    // for legacy records and new attempt records.
    await queryRunner.query(`
      ALTER TABLE public.exam_area_results
      DROP CONSTRAINT IF EXISTS
        exam_area_results_exam_id_exam_area_id_key
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        uq_exam_area_results_legacy_exam_area
      ON public.exam_area_results (exam_id, exam_area_id)
      WHERE attempt_id IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        uq_exam_area_results_attempt_exam_area
      ON public.exam_area_results (attempt_id, exam_area_id)
      WHERE attempt_id IS NOT NULL
    `);

    // Apply the same separation to error reviews.
    await queryRunner.query(`
      ALTER TABLE public.exam_error_reviews
      DROP CONSTRAINT IF EXISTS
        uq_exam_error_reviews_exam_error
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        uq_exam_error_reviews_legacy_exam_error
      ON public.exam_error_reviews (exam_id, error_type_id)
      WHERE attempt_id IS NULL
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS
        uq_exam_error_reviews_attempt_error
      ON public.exam_error_reviews (attempt_id, error_type_id)
      WHERE attempt_id IS NOT NULL
    `);
  }

  public async down(): Promise<void> {
    throw new Error(
      "This migration is intentionally irreversible. " +
        "Do not remove exam attempts or historical data. " +
        "Use a new forward migration for future schema changes.",
    );
  }
}
