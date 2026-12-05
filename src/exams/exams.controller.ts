import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import {
  ApiBearerAuth,
  ApiBody,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiTags,
} from "@nestjs/swagger";
import { ExamsService } from "./exams.service";
import { CreateExamDto } from "./dto/create-exam.dto";
import { UpdateExamDto } from "./dto/update-exam.dto";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { Roles } from "../auth/decorators/roles.decorator";
import { Role } from "../users/enums/role.enum";
import { CreateExamActivityDto } from "./dto/create-exam-activity.dto";
import { ApplyExamErrorDto } from "./dto/apply-exam-error.dto";
import { SubmitIdentifiedErrorsDto } from "./dto/submit-identified-errors.dto";
import { StartExamDto } from "./dto/start-exam.dto";

@ApiTags("Exams")
@ApiBearerAuth("access-token")
@Controller("exams")
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExamsController {
  constructor(private readonly examsService: ExamsService) {}

  @ApiOperation({
    summary: "Get exams created by coaches",
    description:
      "Coaches see only exams they personally created. Head coaches can see all exams or filter by the ID of the coach who created them.",
  })
  @ApiQuery({
    name: "createdByCoachId",
    required: false,
    description:
      "Filter exams by the ID of the coach who created them. Head coach only.",
    example: 10,
  })
  @Get("created")
  @Roles(Role.COACH, Role.HEAD_COACH)
  getCreatedExams(
    @Req() request: any,
    @Query("createdByCoachId") createdByCoachId?: string,
  ) {
    return this.examsService.getCreatedExams(
      Number(request.user.id),
      request.user.role,
      createdByCoachId,
    );
  }

  @ApiOperation({
    summary: "List my exams",
    description:
      "Student-only. Returns exams owned by the authenticated student, including student/session/coach/course/exam-area display fields. No request body is needed.",
  })
  @Get("my")
  @Roles(Role.STUDENT)
  getMyExams(@Req() request: any) {
    return this.examsService.getMyExams(Number(request.user.id));
  }

  @ApiOperation({
    summary: "List my exams waiting for confirmation",
    description:
      "Student-only. Returns this student’s PENDING exams with session name/date, course name, coach name, student name, exam area, duration, mode, and exam type so the frontend can show a confirmation screen before starting.",
  })
  @Get("my/pending")
  @Roles(Role.STUDENT)
  getMyPendingExams(@Req() request: any) {
    return this.examsService.getMyPendingExams(Number(request.user.id));
  }

  @ApiOperation({
    summary: "Get one of my exams",
    description:
      "Student-only. The exam must belong to the authenticated student.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "Existing exam ID owned by the logged-in student.",
  })
  @Get("my/:id")
  @Roles(Role.STUDENT)
  getMyExamById(
    @Param("id", ParseIntPipe) examId: number,
    @Req() request: any,
  ) {
    return this.examsService.getMyExamById(examId, Number(request.user.id));
  }

  @ApiOperation({
    summary: "Get available error options for student identification",
    description:
      "Student-only. Available after the external exam log has been received.",
  })
  @ApiParam({ name: "id", example: 25 })
  @Get(":id/error-options")
  @Roles(Role.STUDENT)
  getStudentErrorOptions(
    @Param("id", ParseIntPipe) examId: number,
    @Req() request: any,
  ) {
    return this.examsService.getStudentErrorOptions(
      examId,
      Number(request.user.id),
    );
  }

  @ApiOperation({
    summary: "Get error options for a specific official attempt",
    description:
      "Student-only. The attempt must belong to the student and be awaiting error review.",
  })
  @Get(":id/attempts/:attemptId/error-options")
  @Roles(Role.STUDENT)
  getAttemptStudentErrorOptions(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Req() request: any,
  ) {
    return this.examsService.getAttemptStudentErrorOptions(
      examId,
      attemptId,
      Number(request.user.id),
    );
  }

  @ApiOperation({
    summary: "Submit identified errors for an official attempt",
    description:
      "Student-only. Creates the score and report-card result for this specific official attempt.",
  })
  @Post(":id/attempts/:attemptId/identified-errors")
  @Roles(Role.STUDENT)
  submitAttemptIdentifiedErrors(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Body() dto: SubmitIdentifiedErrorsDto,
    @Req() request: any,
  ) {
    return this.examsService.submitAttemptIdentifiedErrors(
      examId,
      attemptId,
      Number(request.user.id),
      dto,
    );
  }

  @ApiOperation({
    summary: "Submit errors identified by student",
    description:
      "Student-only. The backend compares the selected errors with actual exam activities and creates the report card.",
  })
  @ApiParam({ name: "id", example: 25 })
  @ApiBody({ type: SubmitIdentifiedErrorsDto })
  @Post(":id/identified-errors")
  @Roles(Role.STUDENT)
  submitIdentifiedErrors(
    @Param("id", ParseIntPipe) examId: number,
    @Body() dto: SubmitIdentifiedErrorsDto,
    @Req() request: any,
  ) {
    return this.examsService.submitIdentifiedErrors(
      examId,
      Number(request.user.id),
      dto,
    );
  }

  @ApiOperation({
    summary: "Search exams for report cards",
    description:
      "Coaches can search their own exams. Head coaches can search all exams. Students cannot access this endpoint.",
  })
  @ApiQuery({ name: "studentCode", required: false })
  @ApiQuery({ name: "studentName", required: false })
  @ApiQuery({ name: "courseId", required: false })
  @ApiQuery({ name: "sessionId", required: false })
  @ApiQuery({ name: "examAreaId", required: false })
  @ApiQuery({
    name: "examType",
    required: false,
    enum: ["real_hardware", "interactive"],
  })
  @ApiQuery({
    name: "status",
    required: false,
    enum: [
      "PENDING",
      "IN_PROGRESS",
      "AWAITING_STUDENT_REVIEW",
      "COMPLETED",
      "ABANDONED",
    ],
  })
  @ApiQuery({
    name: "fromDate",
    required: false,
    example: "2026-10-01",
  })
  @ApiQuery({
    name: "toDate",
    required: false,
    example: "2026-10-31",
  })
  @Get("reports")
  @Roles(Role.COACH, Role.HEAD_COACH)
  searchReportExams(
    @Query("studentCode") studentCode: string,
    @Query("studentName") studentName: string,
    @Query("courseId") courseId: string,
    @Query("sessionId") sessionId: string,
    @Query("examAreaId") examAreaId: string,
    @Query("examType") examType: string,
    @Query("status") status: string,
    @Query("fromDate") fromDate: string,
    @Query("toDate") toDate: string,
    @Query("coachId") coachId: string,
    @Req() request: any,
  ) {
    return this.examsService.searchReportExams(
      {
        studentCode,
        studentName,
        courseId,
        sessionId,
        examAreaId,
        examType,
        status,
        fromDate,
        toDate,
        coachId,
      },
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Get a completed exam report card",
    description:
      "Coaches can view completed exams they are responsible for. Head coaches can view all completed exams. Students cannot access report cards.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "ID of an existing completed exam.",
  })
  @ApiOkResponse({
    description: "Completed exam report card and activity detail.",
    schema: {
      example: {
        exam: {
          examId: 1,
          mode: "exam",
          examType: "real_hardware",
          status: "COMPLETED",
          startedAt: "2026-10-27T08:00:00.000Z",
          finishedAt: "2026-10-27T08:12:00.000Z",
          totalScore: "14.00",
          studentId: 3,
          studentCode: "ST003",
          studentFirstName: "Ali",
          studentLastName: "Ahmadi",
          sessionId: 2,
          sessionName: "Introduction Session",
          sessionDate: "2026-10-27",
          sessionTime: "10:00:00",
          courseId: 1,
          courseName: "Autumn 2026",
          coachId: 2,
          coachPersonnelCode: "COACH001",
          coachFirstName: "Sara",
          coachLastName: "Ahmadi",
          examAreaId: 1,
          examAreaName: "Test 1",
          baseScore: "20.00",
          durationMinutes: 15,
          passed: false,
          areaScore: "14.00",
        },
        scoring: {
          baseScore: "20.00",
          totalPenalty: "6.00",
          errorCount: 1,
          totalScore: "14.00",
          passed: false,
          result: "FAILED",
        },
        activities: [
          {
            id: 1,
            examAreaId: 1,
            examAreaName: "Test 1",
            errorTypeId: 2,
            activityType: "error",
            title: "Wrong order",
            penalty: "6.00",
            occurredAt: "2026-10-27T08:05:00.000Z",
          },
        ],
      },
    },
  })
  @Get(":id/report-card")
  @Roles(Role.COACH, Role.HEAD_COACH)
  getReportCard(
    @Param("id", ParseIntPipe) examId: number,
    @Req() request: any,
  ) {
    return this.examsService.getReportCard(
      examId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "List activities for an exam",
    description:
      "Use an exam ID that the authenticated user is allowed to access. No request body is needed.",
  })
  @ApiParam({ name: "id", example: 1, description: "Existing exam ID." })
  @Get(":id/activities")
  @Roles(Role.COACH, Role.HEAD_COACH)
  getExamActivities(
    @Param("id", ParseIntPipe) examId: number,
    @Req() request: any,
  ) {
    return this.examsService.getExamActivities(
      examId,
      Number(request.user.id),
      request.user.role,
    );
  }
  @ApiOperation({
    summary: "List attempts for an exam",
    description:
      "Students can view their own attempts. Coaches can view attempts for exams they created. Head coaches can view all attempts.",
  })
  @Get(":id/attempts")
  @Roles(Role.STUDENT, Role.COACH, Role.HEAD_COACH)
  getExamAttempts(
    @Param("id", ParseIntPipe) examId: number,
    @Req() request: any,
  ) {
    return this.examsService.getExamAttempts(
      examId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Get details of a specific attempt",
  })
  @Get(":id/attempts/:attemptId")
  @Roles(Role.STUDENT, Role.COACH, Role.HEAD_COACH)
  getExamAttempt(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Req() request: any,
  ) {
    return this.examsService.getExamAttempt(
      examId,
      attemptId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Get activities for a specific attempt",
  })
  @Get(":id/attempts/:attemptId/activities")
  @Roles(Role.COACH, Role.HEAD_COACH)
  getAttemptActivities(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Req() request: any,
  ) {
    return this.examsService.getAttemptActivities(
      examId,
      attemptId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Get report card for a specific official attempt",
    description:
      "Only completed Official attempts have report cards. Coaches must be the exam creator.",
  })
  @Get(":id/attempts/:attemptId/report-card")
  @Roles(Role.COACH, Role.HEAD_COACH)
  getAttemptReportCard(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Req() request: any,
  ) {
    return this.examsService.getAttemptReportCard(
      examId,
      attemptId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Create an exam",
    description:
      "Coach or head coach. sessionId, studentId and examAreaId must refer to existing records; the student should be enrolled in the session.",
  })
  @ApiBody({ type: CreateExamDto })
  @Post()
  @Roles(Role.COACH, Role.HEAD_COACH)
  createExam(@Body() dto: CreateExamDto, @Req() request: any) {
    return this.examsService.createExam(
      dto,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Update a pending exam before the student starts it",
    description:
      "Coach or head coach only. The exam must still be PENDING. Coaches may edit only exams they are responsible for and may not move an exam to another coach’s session. The selected student must be enrolled in the selected session. If any activities/errors have already been recorded, cancel the exam and create a new one instead.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "Existing exam ID with PENDING status.",
  })
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        sessionId: { type: "integer", example: 2 },
        studentId: { type: "integer", example: 3 },
        examAreaId: { type: "integer", example: 1 },
        mode: {
          type: "string",
          enum: ["exam", "practice"],
          example: "practice",
        },
        examType: {
          type: "string",
          enum: ["real_hardware", "interactive"],
          example: "interactive",
        },
      },
      example: { mode: "practice", examType: "interactive" },
    },
    examples: {
      changeMode: {
        summary: "Change only the mode to practice",
        value: { mode: "practice" },
      },
      changeExamSetup: {
        summary: "Change the mode and type",
        value: { mode: "practice", examType: "interactive" },
      },
      changeSessionStudentAndArea: {
        summary: "Change the session, student, and exam area",
        value: { sessionId: 2, studentId: 3, examAreaId: 1 },
      },
    },
  })
  @Patch(":id")
  @Roles(Role.COACH, Role.HEAD_COACH)
  updatePendingExam(
    @Param("id", ParseIntPipe) examId: number,
    @Body() dto: UpdateExamDto,
    @Req() request: any,
  ) {
    return this.examsService.updatePendingExam(
      examId,
      dto,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Cancel a pending exam before student confirmation",
    description:
      "Coach or head coach only. Only a PENDING exam can be canceled. Cancellation keeps the record for history by changing its status to ABANDONED; it does not hard-delete the exam.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "Existing exam ID with PENDING status.",
  })
  @Post(":id/cancel")
  @Roles(Role.COACH, Role.HEAD_COACH)
  cancelPendingExam(
    @Param("id", ParseIntPipe) examId: number,
    @Req() request: any,
  ) {
    return this.examsService.cancelPendingExam(
      examId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Soft delete an exam",
    description:
      "Coach or head coach only. Exams can be deleted only when pending, completed, or abandoned and when no active attempt exists. Historical data is preserved.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "Exam ID",
  })
  @Delete(":id")
  @Roles(Role.COACH, Role.HEAD_COACH)
  deleteExam(@Param("id", ParseIntPipe) examId: number, @Req() request: any) {
    return this.examsService.deleteExam(
      examId,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Start an exam or an independent attempt",
    description:
      "Students can start a legacy exam without a request body. " +
      "For new exams, mode must be practice or exam.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "Exam ID belonging to the logged-in student.",
  })
  @ApiBody({
    type: StartExamDto,
    required: false,
  })
  @Post(":id/start")
  @Roles(Role.STUDENT)
  startExam(
    @Param("id", ParseIntPipe) examId: number,
    @Body() dto: StartExamDto,
    @Req() request: any,
  ) {
    return this.examsService.startExam(
      examId,
      Number(request.user.id),
      dto?.mode,
    );
  }
  @ApiOperation({
    summary: "Record an exam activity",
    description:
      "Student-only. Use the correct example for a successful step, or the error example to report a predefined procedure error.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description:
      "Existing exam ID that is IN_PROGRESS and belongs to the logged-in student.",
  })
  @ApiBody({
    schema: {
      type: "object",
      required: ["activityType"],
      properties: {
        activityType: {
          type: "string",
          enum: ["correct", "error"],
          example: "correct",
        },
        errorTypeId: { type: "integer", minimum: 1, example: 1 },
      },
    },
    examples: {
      correctStep: {
        summary: "Record a correct step",
        value: { activityType: "correct" },
      },
      procedureError: {
        summary: "Report a procedure error",
        value: { activityType: "error", errorTypeId: 1 },
      },
    },
  })

  // @Post(':id/activities')
  // @Roles(Role.STUDENT)
  // createActivity(
  //   @Param('id', ParseIntPipe) examId: number,
  //   @Body() dto: CreateExamActivityDto,
  //   @Req() request: any,
  // ) {
  //   return this.examsService.createActivity(
  //     examId,
  //     Number(request.user.id),
  //     dto,
  //   );
  // }
  @ApiOperation({
    summary: "Abandon an unfinished exam attempt",
    description:
      "Student-only. The attempt remains in history and consumes one attempt.",
  })
  @Post(":id/attempts/:attemptId/abandon")
  @Roles(Role.STUDENT)
  abandonExamAttempt(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Req() request: any,
  ) {
    return this.examsService.abandonExamAttempt(
      examId,
      attemptId,
      Number(request.user.id),
    );
  }

  @ApiOperation({
    summary: "Record a visual error for a specific attempt",
    description:
      "Only the exam creator or head coach can record visual errors for an active attempt.",
  })
  @Post(":id/attempts/:attemptId/visual-errors")
  @Roles(Role.COACH, Role.HEAD_COACH)
  createAttemptVisualError(
    @Param("id", ParseIntPipe) examId: number,
    @Param("attemptId", ParseUUIDPipe) attemptId: string,
    @Body() dto: ApplyExamErrorDto,
    @Req() request: any,
  ) {
    return this.examsService.createAttemptVisualError(
      examId,
      attemptId,
      dto,
      Number(request.user.id),
      request.user.role,
    );
  }
  @ApiOperation({
    summary: "Apply a pre-exam error",
    description:
      "Coach or head coach. Exam must be PENDING; errorTypeId must refer to a predefined coach_applied or visual error for this exam area.",
  })
  @ApiParam({
    name: "id",
    example: 1,
    description: "Existing pending exam ID.",
  })
  @ApiBody({ type: ApplyExamErrorDto })
  @Post(":id/apply-error")
  @Roles(Role.COACH, Role.HEAD_COACH)
  applyError(
    @Param("id", ParseIntPipe) examId: number,
    @Body() dto: ApplyExamErrorDto,
    @Req() request: any,
  ) {
    return this.examsService.applyError(
      examId,
      dto,
      Number(request.user.id),
      request.user.role,
    );
  }

  @ApiOperation({
    summary: "Record a visual error during an exam",
    description:
      "Coach or head coach. Use a predefined visual error applicable to this exam area.",
  })
  @ApiParam({ name: "id", example: 1, description: "Existing exam ID." })
  @ApiBody({ type: ApplyExamErrorDto })
  @Post(":id/visual-errors")
  @Roles(Role.COACH, Role.HEAD_COACH)
  createVisualError(
    @Param("id", ParseIntPipe) examId: number,
    @Body() dto: ApplyExamErrorDto,
    @Req() request: any,
  ) {
    return this.examsService.createVisualError(
      examId,
      dto,
      Number(request.user.id),
      request.user.role,
    );
  }

  // @ApiOperation({ summary: 'Finish an exam', description: 'Student-only. The exam must be IN_PROGRESS and belong to the logged-in student. No request body is needed.' })
  // @ApiParam({ name: 'id', example: 1, description: 'Existing in-progress exam ID belonging to the logged-in student.' })
  // @Post(':id/finish')
  // @Roles(Role.STUDENT)
  // finishExam(@Param('id', ParseIntPipe) examId: number, @Req() request: any) {
  //   return this.examsService.finishExam(examId, Number(request.user.id));
  // }
}
