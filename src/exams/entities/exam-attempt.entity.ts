import {
  Entity,
  PrimaryColumn,
  Column,
  Index,
} from 'typeorm';

@Entity({ name: 'exam_attempts' })
@Index(
  'uq_exam_attempts_exam_mode_number',
  ['examId', 'mode', 'attemptNumber'],
  { unique: true },
)
@Index(
  'uq_exam_attempts_one_active_per_mode',
  ['examId', 'mode'],
  {
    unique: true,
    where: `"status" IN ('IN_PROGRESS', 'AWAITING_STUDENT_REVIEW')`,
  },
)
export class ExamAttempt {
  @PrimaryColumn({
    type: 'uuid',
  })
  id: string;

  @Column({
    name: 'exam_id',
    type: 'integer',
  })
  examId: number;

  @Column({
    type: 'varchar',
    length: 10,
  })
  mode: 'exam' | 'practice';

  @Column({
    name: 'attempt_number',
    type: 'integer',
  })
  attemptNumber: number;

  @Column({
    type: 'varchar',
    length: 30,
    default: 'IN_PROGRESS',
  })
  status:
    | 'IN_PROGRESS'
    | 'AWAITING_STUDENT_REVIEW'
    | 'COMPLETED'
    | 'ABANDONED';

  @Column({
    name: 'started_at',
    type: 'timestamp without time zone',
    default: () => 'now()',
  })
  startedAt: Date;

  @Column({
    name: 'finished_at',
    type: 'timestamp without time zone',
    nullable: true,
  })
  finishedAt: Date | null;

  @Column({
    name: 'base_score',
    type: 'numeric',
    precision: 8,
    scale: 2,
    nullable: true,
  })
  baseScore: string | null;

  @Column({
    name: 'duration_minutes',
    type: 'integer',
    nullable: true,
  })
  durationMinutes: number | null;

  @Column({
    name: 'total_score',
    type: 'numeric',
    precision: 8,
    scale: 2,
    nullable: true,
  })
  totalScore: string | null;
}