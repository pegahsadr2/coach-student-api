import { ApiProperty } from "@nestjs/swagger";
import { IsIn } from "class-validator";

export class StartExamDto {
  @ApiProperty({
    enum: ["exam", "practice"],
    example: "practice",
    description:
      "Select practice or official mode for this attempt. The value exam represents Official.",
  })
  @IsIn(["exam", "practice"])
  mode: "exam" | "practice";
}
