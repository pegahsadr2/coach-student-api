import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsIn,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';

/**
 * Only exams without started attempts can have their main
 * configuration edited. Attempt limits are validated separately
 * by the service.
 */
export class UpdateExamDto {
  @ApiPropertyOptional({
    example: 2,
    minimum: 1,
    description: 'Existing session ID.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  sessionId?: number;

  @ApiPropertyOptional({
    example: 3,
    minimum: 1,
    description: 'Existing student ID enrolled in the selected session.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  studentId?: number;

  @ApiPropertyOptional({
    example: 2,
    minimum: 1,
    description: 'Existing exam area ID.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  examAreaId?: number;

  @ApiPropertyOptional({
    example: 'practice',
    enum: ['exam', 'practice'],
    deprecated: true,
    description: 'Legacy field. New exams select their mode per attempt.',
  })
  @IsOptional()
  @IsIn(['exam', 'practice'])
  mode?: 'exam' | 'practice';

  @ApiPropertyOptional({
    example: 'interactive',
    enum: ['real_hardware', 'interactive'],
  })
  @IsOptional()
  @IsIn(['real_hardware', 'interactive'])
  examType?: 'real_hardware' | 'interactive';

  @ApiPropertyOptional({
    example: 3,
    minimum: 1,
    description: 'Maximum Practice attempts.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxPracticeAttempts?: number;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    description: 'Maximum Official attempts.',
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxOfficialAttempts?: number;
}