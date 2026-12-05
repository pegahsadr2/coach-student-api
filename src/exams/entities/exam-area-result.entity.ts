import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  Index,
} from 'typeorm';

@Entity({ name: 'exam_area_results' })
@Index(
  'uq_exam_area_results_legacy_exam_area',
  ['examId', 'examAreaId'],
  {
    unique: true,
    where: '"attempt_id" IS NULL',
  },
)
@Index(
  'uq_exam_area_results_attempt_exam_area',
  ['attemptId', 'examAreaId'],
  {
    unique: true,
    where: '"attempt_id" IS NOT NULL',
  },
)
export class ExamAreaResult {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'exam_id', type: 'integer' })
  examId: number;

  @Column({
    name: 'attempt_id',
    type: 'uuid',
    nullable: true,
  })
  attemptId: string | null;

  @Column({ name: 'exam_area_id', type: 'integer' })
  examAreaId: number;

  @Column({ type: 'boolean', default: false })
  passed: boolean;

  @Column({
    type: 'numeric',
    precision: 8,
    scale: 2,
    default: 0,
  })
  score: string;
}