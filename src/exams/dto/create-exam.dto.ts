import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsIn, IsOptional, Min } from "class-validator";

export class CreateExamDto {
  @ApiProperty({
    example: 1,
    minimum: 1,
    description: "ID of an existing session.",
  })
  @IsInt()
  @Min(1)
  sessionId: number;

  @ApiProperty({
    example: 1,
    minimum: 1,
    description: "ID of an existing student enrolled in the session.",
  })
  @IsInt()
  @Min(1)
  studentId: number;

  @ApiProperty({
    example: 1,
    minimum: 1,
    description: "ID of an existing exam area.",
  })
  @IsInt()
  @Min(1)
  examAreaId: number;

  @ApiPropertyOptional({
    enum: ["exam", "practice"],
    example: "exam",
    deprecated: true,
    description:
      "Legacy field retained for API compatibility. New exams support both modes; the student selects the mode when starting an attempt.",
  })
  @IsOptional()
  @IsIn(["exam", "practice"])
  mode?: "exam" | "practice";

  @ApiProperty({
    enum: ["real_hardware", "interactive"],
    example: "real_hardware",
  })
  @IsIn(["real_hardware", "interactive"])
  examType: "real_hardware" | "interactive";

  @ApiPropertyOptional({
    example: 3,
    minimum: 1,
    default: 3,
    description:
      "Maximum number of Practice attempts for this student and exam.",
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxPracticeAttempts?: number;

  @ApiPropertyOptional({
    example: 1,
    minimum: 1,
    default: 1,
    description:
      "Maximum number of Official attempts for this student and exam.",
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  maxOfficialAttempts?: number;
}
