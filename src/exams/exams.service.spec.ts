import { ForbiddenException } from '@nestjs/common';
import { Role } from '../users/enums/role.enum';
import { ExamsService } from './exams.service';

describe('ExamsService', () => {
  let service: ExamsService;
  let examRepository: any;
  let sessionRepository: any;
  let studentRepository: any;
  let examActivityRepository: any;

  beforeEach(() => {
    examRepository = {
      findOne: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
      manager: {
        query: jest.fn(),
        transaction: jest.fn(),
      },
    };
    sessionRepository = { findOne: jest.fn() };
    studentRepository = { findOne: jest.fn() };
    examActivityRepository = {
      find: jest.fn(),
      create: jest.fn(),
      save: jest.fn(),
    };
    service = new ExamsService(
      examRepository,
      sessionRepository,
      studentRepository,
      examActivityRepository,
      {} as any,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('denies a coach whose ID differs from createdByCoachId even if coachId matches', async () => {
    examRepository.findOne.mockResolvedValue({
      id: 10,
      coachId: 7,
      createdByCoachId: 8,
    });

    await expect(
      service.getExamActivities(10, 7, Role.COACH),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a coach to access an exam they created even if the responsible coach differs', async () => {
    examRepository.findOne.mockResolvedValue({
      id: 10,
      coachId: 20,
      createdByCoachId: 7,
    });
    examActivityRepository.find.mockResolvedValue([]);

    await expect(
      service.getExamActivities(10, 7, Role.COACH),
    ).resolves.toEqual([]);
  });

  it('filters report searches by creator for ordinary coaches', async () => {
    examRepository.manager.query.mockResolvedValue([]);

    await service.searchReportExams({}, 7, Role.COACH);

    expect(examRepository.manager.query).toHaveBeenCalledWith(
      expect.stringContaining('e.created_by_coach_id = $1'),
      [7],
    );
  });

  it('does not filter report searches for head coaches, including NULL creators', async () => {
    examRepository.manager.query.mockResolvedValue([]);

    await service.searchReportExams({}, 1, Role.HEAD_COACH);

    expect(examRepository.manager.query).toHaveBeenCalledWith(
      expect.stringContaining('WHERE TRUE'),
      [],
    );
  });

  it('records the authenticated coach ID as creator and ignores frontend creator fields', async () => {
    sessionRepository.findOne.mockResolvedValue({
      id: 3,
      coachId: 7,
    });
    studentRepository.findOne.mockResolvedValue({ id: 4 });
    examRepository.manager.query
      .mockResolvedValueOnce([{ 1: 1 }])
      .mockResolvedValueOnce([{
        id: 2,
        score_weight: '20.00',
        duration_minutes: 30,
      }]);
    examRepository.create.mockImplementation((value) => value);
    examRepository.save.mockImplementation(async (exam) => exam);

    const result = await service.createExam(
      {
        sessionId: 3,
        studentId: 4,
        examAreaId: 2,
        mode: 'exam',
        examType: 'real_hardware',
        createdByCoachId: 999,
      } as any,
      7,
      Role.COACH,
    );

    expect(result.createdByCoachId).toBe(7);
    expect(result.coachId).toBe(7);
  });
});
