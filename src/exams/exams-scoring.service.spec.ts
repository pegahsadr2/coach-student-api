
import { ExamsService } from "./exams.service";
import { Exam } from "./entities/exam.entity";
import { ExamActivity } from "./entities/exam-activity.entity";
import { ExamAreaResult } from "./entities/exam-area-result.entity";

describe("ExamsService - Scoring Rules", () => {
  let service: ExamsService;
  let exam: any;

  let examTxRepository: any;
  let resultRepository: any;
  let activityTxRepository: any;
  let transactionManager: any;
  let examRepository: any;

  beforeEach(() => {
    exam = {
      id: 10,
      studentId: 20,
      examAreaId: 3,
      attemptsEnabled: false,
      status: "AWAITING_STUDENT_REVIEW",
      baseScore: "20.00",
      durationMinutes: 30,
      totalScore: null,
    };

    examTxRepository = {
      findOne: jest.fn().mockImplementation(async () => exam),
      save: jest.fn(async (value) => value),
    };

    resultRepository = {
      findOne: jest.fn().mockResolvedValue(null),
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
    };

    activityTxRepository = {};

    transactionManager = {
      getRepository: jest.fn((entity) => {
        if (entity === Exam) return examTxRepository;
        if (entity === ExamAreaResult) return resultRepository;
        if (entity === ExamActivity) return activityTxRepository;

        throw new Error(`Unexpected repository: ${entity.name}`);
      }),
      query: jest.fn(),
    };

    examRepository = {
      manager: {
        transaction: jest.fn(async (callback) =>
          callback(transactionManager),
        ),
      },
    };

    service = new ExamsService(
      examRepository,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  it("charges a missed visual error only once", async () => {
    transactionManager.query
      .mockResolvedValueOnce([
        {
          id: 31,
          name: "Visual error",
          kind: "visual",
          penalty: "6.00",
        },
      ])
      .mockResolvedValueOnce([
        { error_type_id: 31, actual_count: 1 },
      ])
      .mockResolvedValueOnce([]) // Save error review
      .mockResolvedValueOnce([
        {
          activity_penalty: "6.00",
          error_count: 1,
          coach_applied_error_count: 0,
        },
      ]);

    const result = await service.submitIdentifiedErrors(
      10,
      20,
      { errorTypeIds: [] } as any,
    );

    expect(result.activityPenalty).toBe(6);
    expect(result.identificationPenalty).toBe(0);
    expect(result.totalPenalty).toBe(6);
    expect(result.totalScore).toBe("14.00");

    const savedReview = transactionManager.query.mock.calls[2][1];

    expect(savedReview[7]).toBe("MISSED");
    expect(savedReview[8]).toBe("0.00");
  });

  it("fails an exam when a coach-applied error occurred, even if identified", async () => {
    transactionManager.query
      .mockResolvedValueOnce([
        {
          id: 32,
          name: "Coach applied error",
          kind: "coach_applied",
          penalty: "1.50",
        },
      ])
      .mockResolvedValueOnce([
        { error_type_id: 32, actual_count: 1 },
      ])
      .mockResolvedValueOnce([]) // Save error review
      .mockResolvedValueOnce([
        {
          activity_penalty: "0.00",
          error_count: 0,
          coach_applied_error_count: 1,
        },
      ]);

    const result = await service.submitIdentifiedErrors(
      10,
      20,
      { errorTypeIds: [32] } as any,
    );

    expect(result.coachAppliedErrorCount).toBe(1);
    expect(result.identificationPenalty).toBe(0);
    expect(result.totalScore).toBe("20.00");
    expect(result.passed).toBe(false);
    expect(result.result).toBe("FAILED");

    const savedReview = transactionManager.query.mock.calls[2][1];

    expect(savedReview[7]).toBe("CORRECTLY_IDENTIFIED");
    expect(savedReview[8]).toBe("0.00");
  });

  it("fails finishExam when a coach-applied error exists", async () => {
    exam.status = "IN_PROGRESS";

    transactionManager.query.mockResolvedValueOnce([
      {
        total_penalty: "0.00",
        error_count: 0,
        coach_applied_error_count: 1,
      },
    ]);

    const result = await service.finishExam(10, 20);

    expect(result.status).toBe("COMPLETED");
    expect(result.coachAppliedErrorCount).toBe(1);
    expect(result.totalScore).toBe("20.00");
    expect(result.passed).toBe(false);
    expect(result.result).toBe("FAILED");

    expect(examTxRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "COMPLETED",
        totalScore: "20.00",
      }),
    );

    expect(resultRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        passed: false,
        score: "20.00",
      }),
    );
  });
});
