import { BadRequestException } from "@nestjs/common";
import { ExamsService } from "./exams.service";
import { Exam } from "./entities/exam.entity";
import { ExamAttempt } from "./entities/exam-attempt.entity";
import { ExamActivity } from "./entities/exam-activity.entity";
import { ExamAreaResult } from "./entities/exam-area-result.entity";

describe("ExamsService - Independent Attempts", () => {
  let service: ExamsService;

  let examRepository: any;
  let sessionRepository: any;
  let studentRepository: any;
  let activityRepository: any;

  let examTxRepository: any;
  let attemptRepository: any;
  let activityTxRepository: any;
  let resultRepository: any;
  let transactionManager: any;

  let exam: any;

  const activeAttempt = {
    id: "550e8400-e29b-41d4-a716-446655440000",
    examId: 10,
    mode: "practice",
    attemptNumber: 1,
    status: "IN_PROGRESS",
    startedAt: new Date(),
    finishedAt: null,
    baseScore: "20.00",
    durationMinutes: 15,
    totalScore: null,
  };

  beforeEach(() => {
    exam = {
      id: 10,
      studentId: 20,
      sessionId: 5,
      coachId: 7,
      createdByCoachId: 7,
      examAreaId: 3,
      baseScore: "20.00",
      durationMinutes: 15,
      examType: "real_hardware",
      status: "PENDING",
      attemptsEnabled: true,
      maxPracticeAttempts: 3,
      maxOfficialAttempts: 1,
    };

    examTxRepository = {
      findOne: jest.fn().mockResolvedValue(exam),
      save: jest.fn(async (value) => value),
    };

    attemptRepository = {
      findOne: jest.fn(),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
    };

    activityTxRepository = {
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
    };

    resultRepository = {
      findOne: jest.fn(),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
    };

    transactionManager = {
      getRepository: jest.fn((entity) => {
        if (entity === Exam) return examTxRepository;
        if (entity === ExamAttempt) return attemptRepository;
        if (entity === ExamActivity) return activityTxRepository;
        if (entity === ExamAreaResult) return resultRepository;

        throw new Error(`Unexpected repository: ${entity.name}`);
      }),
      query: jest.fn(),
    };

    examRepository = {
      findOne: jest.fn().mockResolvedValue(exam),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
      manager: {
        query: jest.fn(),
        transaction: jest.fn(async (callback) => callback(transactionManager)),
      },
    };

    sessionRepository = {
      findOne: jest.fn(),
    };

    studentRepository = {
      findOne: jest.fn(),
    };

    activityRepository = {
      find: jest.fn(),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
    };

    service = new ExamsService(
      examRepository,
      sessionRepository,
      studentRepository,
      activityRepository,
      {} as any,
    );

    jest
      .spyOn(service as any, "sendExamAttemptToSecondBackend")
      .mockResolvedValue(undefined);
  });

  it("creates the first Practice attempt independently", async () => {
    transactionManager.query
      .mockResolvedValueOnce([]) // Active attempts
      .mockResolvedValueOnce([{ count: 0 }]) // Previous Practice attempts
      .mockResolvedValueOnce([]) // Pre-exam activities
      .mockResolvedValueOnce([
        {
          id: 20,
          studentCode: "ST020",
          firstName: "Test",
          lastName: "Student",
        },
      ])
      .mockResolvedValueOnce([{ id: 3, name: "Area 1" }])
      .mockResolvedValueOnce([]) // Allowed errors
      .mockResolvedValueOnce([]); // Payload pre-exam errors

    const result = await service.startExam(10, 20, "practice");

    expect(result.mode).toBe("practice");
    expect(result.attemptNumber).toBe(1);
    expect(result.status).toBe("IN_PROGRESS");
    expect(result.attemptId).toBeDefined();

    expect(attemptRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        examId: 10,
        mode: "practice",
        attemptNumber: 1,
        totalScore: null,
      }),
    );
  });

  it("rejects Practice when its maximum attempts have been consumed", async () => {
    transactionManager.query
      .mockResolvedValueOnce([]) // No active attempt
      .mockResolvedValueOnce([{ count: 3 }]); // Three consumed

    await expect(service.startExam(10, 20, "practice")).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(attemptRepository.save).not.toHaveBeenCalled();
  });

  it("returns an existing active attempt without consuming another attempt", async () => {
    attemptRepository.findOne.mockResolvedValue(activeAttempt);

    transactionManager.query
      .mockResolvedValueOnce([{ id: activeAttempt.id }])
      .mockResolvedValueOnce([
        {
          id: 20,
          studentCode: "ST020",
          firstName: "Test",
          lastName: "Student",
        },
      ])
      .mockResolvedValueOnce([{ id: 3, name: "Area 1" }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const result = await service.startExam(10, 20, "practice");

    expect(result.attemptId).toBe(activeAttempt.id);
    expect(result.attemptNumber).toBe(1);

    expect(attemptRepository.create).not.toHaveBeenCalled();

    // No attempt-count query should be issued.
    expect(
      transactionManager.query.mock.calls.some(([sql]) =>
        String(sql).includes("COUNT(*)::int AS count"),
      ),
    ).toBe(false);
  });

  it("completes Practice without assigning an official score", async () => {
    const attempt = {
      ...activeAttempt,
      mode: "practice",
    };

    examTxRepository.findOne.mockResolvedValue(exam);
    attemptRepository.findOne.mockResolvedValue(attempt);

    const result = await service.receiveAttemptIntegrationResult(
      10,
      attempt.id,
      {
        startedAt: "2026-11-21T08:00:00.000Z",
        finishedAt: "2026-11-21T08:10:00.000Z",
        activities: [],
      },
    );

    expect(result.status).toBe("COMPLETED");
    expect(result.mode).toBe("practice");

    expect(attemptRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "COMPLETED",
        totalScore: null,
      }),
    );

    expect(examTxRepository.save).not.toHaveBeenCalled();
    expect(resultRepository.save).not.toHaveBeenCalled();
  });

  it("rejects identified-error submission for Practice", async () => {
    examTxRepository.findOne.mockResolvedValue(exam);

    attemptRepository.findOne.mockResolvedValue({
      ...activeAttempt,
      mode: "practice",
      status: "COMPLETED",
    });

    await expect(
      service.submitAttemptIdentifiedErrors(10, activeAttempt.id, 20, {
        errorTypeIds: [],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(resultRepository.save).not.toHaveBeenCalled();
  });

  it("marks an unfinished attempt as abandoned without deleting it", async () => {
    const attempt = { ...activeAttempt };

    attemptRepository.findOne.mockResolvedValue(attempt);

    const result = await service.abandonExamAttempt(10, attempt.id, 20);

    expect(result.status).toBe("ABANDONED");
    expect(result.duplicate).toBe(false);

    expect(attemptRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: attempt.id,
        status: "ABANDONED",
        totalScore: null,
      }),
    );
  });

  it("charges a missed visual error only once", async () => {
    const attempt = {
      ...activeAttempt,
      mode: "exam",
      status: "AWAITING_STUDENT_REVIEW",
    };

    attemptRepository.findOne.mockResolvedValue(attempt);

    transactionManager.query
      .mockResolvedValueOnce([
        {
          id: 31,
          name: "Visual error",
          kind: "visual",
          penalty: "6.00",
        },
      ])
      .mockResolvedValueOnce([{ error_type_id: 31, actual_count: 1 }])
      .mockResolvedValueOnce([]) // Insert review
      .mockResolvedValueOnce([
        {
          activity_penalty: "6.00",
          error_count: 1,
          coach_applied_error_count: 0,
        },
      ]);

    const result = await service.submitAttemptIdentifiedErrors(
      10,
      attempt.id,
      20,
      { errorTypeIds: [] },
    );

    expect(result.activityPenalty).toBe(6);
    expect(result.identificationPenalty).toBe(0);
    expect(result.totalPenalty).toBe(6);
    expect(result.totalScore).toBe("14.00");

    // The saved review must not charge the visual error again.
    expect(transactionManager.query.mock.calls[2][1][9]).toBe("0.00");
  });

  it("fails an official attempt when a coach-applied error occurred, even if identified", async () => {
    const attempt = {
      ...activeAttempt,
      mode: "exam",
      status: "AWAITING_STUDENT_REVIEW",
    };

    attemptRepository.findOne.mockResolvedValue(attempt);

    transactionManager.query
      .mockResolvedValueOnce([
        {
          id: 32,
          name: "Coach applied error",
          kind: "coach_applied",
          penalty: "1.50",
        },
      ])
      .mockResolvedValueOnce([{ error_type_id: 32, actual_count: 1 }])
      .mockResolvedValueOnce([]) // Insert review
      .mockResolvedValueOnce([
        {
          activity_penalty: "0.00",
          error_count: 0,
          coach_applied_error_count: 1,
        },
      ]);

    const result = await service.submitAttemptIdentifiedErrors(
      10,
      attempt.id,
      20,
      { errorTypeIds: [32] },
    );

    expect(result.coachAppliedErrorCount).toBe(1);
    expect(result.identificationPenalty).toBe(0);
    expect(result.totalScore).toBe("20.00");
    expect(result.passed).toBe(false);
    expect(result.result).toBe("FAILED");
  });

  it("charges a false-positive visual error only once", async () => {
    const attempt = {
      ...activeAttempt,
      mode: "exam",
      status: "AWAITING_STUDENT_REVIEW",
    };

    attemptRepository.findOne.mockResolvedValue(attempt);

    transactionManager.query
      .mockResolvedValueOnce([
        {
          id: 33,
          name: "False visual error",
          kind: "visual",
          penalty: "6.00",
        },
      ])
      .mockResolvedValueOnce([]) // No actual occurrence
      .mockResolvedValueOnce([]) // Insert review
      .mockResolvedValueOnce([
        {
          activity_penalty: "0.00",
          error_count: 0,
          coach_applied_error_count: 0,
        },
      ]);

    const result = await service.submitAttemptIdentifiedErrors(
      10,
      attempt.id,
      20,
      { errorTypeIds: [33] },
    );

    expect(result.activityPenalty).toBe(0);
    expect(result.identificationPenalty).toBe(6);
    expect(result.totalPenalty).toBe(6);
    expect(result.totalScore).toBe("14.00");

    // The false-positive penalty is stored only in the review.
    expect(transactionManager.query.mock.calls[2][1][9]).toBe("6.00");
  });
});
