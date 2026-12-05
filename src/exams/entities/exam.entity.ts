import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  DeleteDateColumn,
} from "typeorm";


@Entity({ name: 'exams' })
export class Exam {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'session_id', type: 'integer' })
  sessionId: number;

  @Column({ name: 'student_id', type: 'integer' })
  studentId: number;

  @Column({ name: 'coach_id', type: 'integer' })
  coachId: number;

  @Column({
    name: 'created_by_coach_id',
    type: 'integer',
    nullable: true,
  })
  createdByCoachId: number | null;

  @Column({ name: 'exam_area_id', type: 'integer', nullable: true })
  examAreaId: number | null;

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

  // Old field: retained for compatibility with existing exams.
  @Column({
    type: 'varchar',
    length: 10,
    default: 'exam',
  })
  mode: 'exam' | 'practice';

  @Column({
    name: 'exam_type',
    type: 'varchar',
    length: 20,
    default: 'real_hardware',
  })
  examType: 'real_hardware' | 'interactive';

  // False for all existing exams; true for new exams.
  @Column({
    name: 'attempts_enabled',
    type: 'boolean',
    default: false,
  })
  attemptsEnabled: boolean;

  @Column({
    name: 'max_practice_attempts',
    type: 'integer',
    default: 3,
  })
  maxPracticeAttempts: number;

  @Column({
    name: 'max_official_attempts',
    type: 'integer',
    default: 1,
  })
  maxOfficialAttempts: number;

  // Legacy lifecycle fields. New exams use ExamAttempt.status.
  @Column({
    name: 'started_at',
    type: 'timestamp without time zone',
    nullable: true,
  })
  startedAt: Date | null;

  @Column({
    name: 'finished_at',
    type: 'timestamp without time zone',
    nullable: true,
  })
  finishedAt: Date | null;

  @Column({
    type: 'varchar',
    length: 30,
    default: 'PENDING',
  })
  status:
    | 'PENDING'
    | 'IN_PROGRESS'
    | 'AWAITING_STUDENT_REVIEW'
    | 'COMPLETED'
    | 'ABANDONED';

  @Column({
    name: 'total_score',
    type: 'numeric',
    precision: 8,
    scale: 2,
    nullable: true,
  })
  totalScore: string | null;


  @DeleteDateColumn({
    name: "deleted_at",
    type: "timestamp",
    nullable: true,
  })
  deletedAt: Date | null;
}
