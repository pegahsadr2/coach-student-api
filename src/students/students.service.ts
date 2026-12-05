import {
  Injectable,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import * as bcrypt from "bcrypt";
import { Student } from "./entities/student.entity";
import { CreateStudentDto } from "./dto/create-student.dto";
import { UpdateStudentDto } from "./dto/update-student.dto";
import { Role } from "../users/enums/role.enum";

@Injectable()
export class StudentsService {
  constructor(
    @InjectRepository(Student)
    private readonly studentsRepository: Repository<Student>,
  ) {}

  async findByStudentCode(studentCode: string): Promise<Student | null> {
    return this.studentsRepository.findOne({
      where: { studentCode },
    });
  }

  async searchStudents(filters: {
    studentCode?: string;
    firstName?: string;
    lastName?: string;
    idCardNumber?: string;
  }): Promise<Partial<Student>[]> {
    const normalizedFilters = {
      studentCode: filters.studentCode?.trim(),
      firstName: filters.firstName?.trim(),
      lastName: filters.lastName?.trim(),
      idCardNumber: filters.idCardNumber?.trim(),
    };

    const activeFilters = Object.entries(normalizedFilters).filter(
      ([, value]) => Boolean(value),
    );
    if (activeFilters.length === 0) {
      throw new BadRequestException(
        "Provide at least one search field: studentCode, firstName, lastName, or idCardNumber",
      );
    }

    const query = this.studentsRepository
      .createQueryBuilder("student")
      .select([
        "student.id",
        "student.studentCode",
        "student.firstName",
        "student.lastName",
        "student.fatherName",
        "student.idCardNumber",
        "student.birthDate",
        "student.description",
      ]);

    if (normalizedFilters.studentCode) {
      query.andWhere("student.studentCode ILIKE :studentCode", {
        studentCode: `%${normalizedFilters.studentCode}%`,
      });
    }
    if (normalizedFilters.firstName) {
      query.andWhere("student.firstName ILIKE :firstName", {
        firstName: `%${normalizedFilters.firstName}%`,
      });
    }
    if (normalizedFilters.lastName) {
      query.andWhere("student.lastName ILIKE :lastName", {
        lastName: `%${normalizedFilters.lastName}%`,
      });
    }
    if (normalizedFilters.idCardNumber) {
      query.andWhere("student.idCardNumber ILIKE :idCardNumber", {
        idCardNumber: `%${normalizedFilters.idCardNumber}%`,
      });
    }

    return query
      .orderBy("student.lastName", "ASC")
      .addOrderBy("student.firstName", "ASC")
      .addOrderBy("student.id", "ASC")
      .getMany();
  }

  async create(dto: CreateStudentDto, coachId: number): Promise<Student> {
    const existingStudent = await this.studentsRepository.findOne({
      where: { studentCode: dto.studentCode },
    });

    if (existingStudent) {
      throw new ConflictException(
        "A student with this student code already exists",
      );
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    const student = this.studentsRepository.create({
      studentCode: dto.studentCode,
      passwordHash,
      firstName: dto.firstName,
      lastName: dto.lastName,
      fatherName: dto.fatherName,
      idCardNumber: dto.idCardNumber,
      birthDate: dto.birthDate,
      description: dto.description,
      createdBy: coachId,
    });

    return this.studentsRepository.save(student);
  }
  async findByStudentCodeForLogin(
    studentCode: string,
  ): Promise<Student | null> {
    return this.studentsRepository
      .createQueryBuilder("student")
      .addSelect("student.passwordHash")
      .where("student.studentCode = :studentCode", { studentCode })
      .getOne();
  }
  async findAll(): Promise<Student[]> {
    return this.studentsRepository.find({
      order: { id: "ASC" },
    });
  }

  async findOne(id: number): Promise<Student | null> {
    return this.studentsRepository.findOne({
      where: { id },
    });
  }

  async update(id: number, dto: UpdateStudentDto): Promise<Student> {
    const student = await this.findOne(id);
    if (!student) {
      throw new NotFoundException("Student not found");
    }

    const changes = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    ) as UpdateStudentDto;

    if (Object.keys(changes).length === 0) {
      throw new BadRequestException("Provide at least one field to update");
    }

    if (changes.studentCode && changes.studentCode !== student.studentCode) {
      const existingStudent = await this.studentsRepository.findOne({
        where: { studentCode: changes.studentCode },
      });

      if (existingStudent && existingStudent.id !== id) {
        throw new ConflictException(
          "A student with this student code already exists",
        );
      }
    }

    Object.assign(student, changes);
    return this.studentsRepository.save(student);
  }

  async remove(id: number): Promise<{ message: string; id: number }> {
    const student = await this.findOne(id);
    if (!student) {
      throw new NotFoundException("Student not found");
    }

    try {
      await this.studentsRepository.remove(student);
    } catch (error) {
      const databaseError = error as {
        code?: string;
        driverError?: { code?: string };
      };
      const databaseCode =
        databaseError?.code ?? databaseError?.driverError?.code;
      if (databaseCode === "23503") {
        throw new ConflictException(
          "Cannot delete this student because related records prevent deletion.",
        );
      }
      throw error;
    }

    return { message: "Student deleted successfully", id };
  }

  async getStudentActivityRecords(
    studentId: number,
    coachId: number,
    role: Role,
  ) {
    if (role !== Role.COACH && role !== Role.HEAD_COACH) {
      throw new ForbiddenException(
        "Only coaches and head coaches can view student activity records",
      );
    }

    const student = await this.studentsRepository.findOne({
      where: { id: studentId },
      select: {
        id: true,
        studentCode: true,
        firstName: true,
        lastName: true,
      },
    });

    if (!student) {
      throw new NotFoundException("Student not found");
    }

    // Keep the existing responsible-coach access rule.
    if (role === Role.COACH) {
      const accessRows = await this.studentsRepository.manager.query(
        `SELECT 1
       FROM exams
       WHERE student_id = $1
         AND coach_id = $2
       LIMIT 1`,
        [studentId, coachId],
      );

      if (accessRows.length === 0) {
        throw new ForbiddenException(
          "You are not responsible for this student",
        );
      }
    }

    const coachFilter = role === Role.COACH ? "AND e.coach_id = $2" : "";

    const parameters = role === Role.COACH ? [studentId, coachId] : [studentId];

    const activities = await this.studentsRepository.manager.query(
      `SELECT
       a.id AS "activityId",
       a.activity_type AS "activityType",
       a.title AS "title",
       a.penalty AS "penalty",
       a.occurred_at AS "occurredAt",

       a.attempt_id AS "attemptId",
       at.attempt_number AS "attemptNumber",

       a.exam_area_id AS "examAreaId",
       ea.name AS "examAreaName",

       e.id AS "examId",
       COALESCE(at.mode, e.mode) AS "examMode",
       e.exam_type AS "examType",
       COALESCE(at.status, e.status) AS "examStatus",
       COALESCE(at.started_at, e.started_at) AS "examStartedAt",
       COALESCE(at.finished_at, e.finished_at) AS "examFinishedAt",

       se.id AS "sessionId",
       se.name AS "sessionName",

       c.id AS "courseId",
       c.name AS "courseName"

     FROM exam_activities a

     INNER JOIN exams e
       ON e.id = a.exam_id

     LEFT JOIN exam_attempts at
       ON at.id = a.attempt_id
       AND at.exam_id = e.id

     LEFT JOIN exam_areas ea
       ON ea.id = a.exam_area_id

     LEFT JOIN sessions se
       ON se.id = e.session_id

     LEFT JOIN courses c
       ON c.id = se.course_id

     WHERE e.student_id = $1
       ${coachFilter}

       -- Legacy exams show their original activities.
       -- New exams show only activities attached to an attempt.
       AND (
         (e.attempts_enabled = FALSE AND a.attempt_id IS NULL)
         OR
         (e.attempts_enabled = TRUE AND a.attempt_id IS NOT NULL)
       )

     ORDER BY a.occurred_at DESC NULLS LAST, a.id DESC`,
      parameters,
    );

    return {
      student: {
        id: student.id,
        studentCode: student.studentCode,
        firstName: student.firstName,
        lastName: student.lastName,
      },
      totalActivities: activities.length,
      activities,
    };
  }

  async getAcademicRecord(studentId: number, coachId: number, role: Role) {
    if (role !== Role.COACH && role !== Role.HEAD_COACH) {
      throw new ForbiddenException(
        "Only coaches and head coaches can view academic records",
      );
    }

    const student = await this.studentsRepository.findOne({
      where: { id: studentId },
      select: {
        id: true,
        studentCode: true,
        firstName: true,
        lastName: true,
      },
    });

    if (!student) {
      throw new NotFoundException("Student not found");
    }

    if (role === Role.COACH) {
      const accessRows = await this.studentsRepository.manager.query(
        `SELECT 1
       FROM exams
       WHERE student_id = $1
         AND coach_id = $2
       LIMIT 1`,
        [studentId, coachId],
      );

      if (accessRows.length === 0) {
        throw new ForbiddenException(
          "You are not responsible for this student",
        );
      }
    }

    const results = await this.studentsRepository.manager.query(
      `SELECT
       e.id AS "examId",

       at.id AS "attemptId",
       at.attempt_number AS "attemptNumber",

       COALESCE(at.mode, e.mode) AS "mode",
       e.exam_type AS "examType",
       COALESCE(at.status, e.status) AS "status",

       COALESCE(at.started_at, e.started_at) AS "startedAt",
       COALESCE(at.finished_at, e.finished_at) AS "finishedAt",
       COALESCE(at.total_score, e.total_score) AS "totalScore",

       se.id AS "sessionId",
       se.name AS "sessionName",
       se.session_date AS "sessionDate",

       c.id AS "courseId",
       c.name AS "courseName",

       co.id AS "coachId",
       co.personnel_code AS "coachPersonnelCode",
       co.first_name AS "coachFirstName",
       co.last_name AS "coachLastName",

       ea.id AS "examAreaId",
       ea.name AS "examArea",

       COALESCE(
         ear.score,
         at.total_score,
         e.total_score
       ) AS "score",

       CASE
         WHEN ear.passed IS NOT NULL THEN ear.passed

         ELSE NOT EXISTS (
           SELECT 1
           FROM exam_activities activity

           WHERE activity.exam_id = e.id

             AND (
               (
                 at.id IS NULL
                 AND activity.attempt_id IS NULL
               )
               OR activity.attempt_id = at.id
             )

             AND activity.activity_type IN (
               'error',
               'visual_error',
               'failure'
             )
         )
       END AS "passed",

       (ear.id IS NOT NULL) AS "hasStoredAreaResult"

     FROM exams e

     LEFT JOIN exam_attempts at
       ON at.exam_id = e.id
       AND at.mode = 'exam'
       AND at.status = 'COMPLETED'
       AND e.attempts_enabled = TRUE

     LEFT JOIN sessions se
       ON se.id = e.session_id

     LEFT JOIN courses c
       ON c.id = se.course_id

     LEFT JOIN coaches co
       ON co.id = e.coach_id

     LEFT JOIN exam_areas ea
       ON ea.id = e.exam_area_id

     LEFT JOIN exam_area_results ear
       ON ear.exam_id = e.id
       AND ear.exam_area_id = e.exam_area_id
       AND (
         (
           at.id IS NULL
           AND ear.attempt_id IS NULL
         )
         OR ear.attempt_id = at.id
       )

     WHERE e.student_id = $1

       AND (
         -- Preserve all completed legacy exam records.
         (
           e.attempts_enabled = FALSE
           AND e.status = 'COMPLETED'
         )

         OR

         -- New exams only show completed Official attempts.
         (
           e.attempts_enabled = TRUE
           AND at.id IS NOT NULL
         )
       )

     ORDER BY
       COALESCE(at.finished_at, e.finished_at) DESC NULLS LAST,
       e.id DESC,
       at.attempt_number DESC`,
      [studentId],
    );

    return {
      student: {
        id: student.id,
        studentCode: student.studentCode,
        firstName: student.firstName,
        lastName: student.lastName,
      },
      results,
    };
  }

  async getCourseAcademicRecords(coachId: number, role: Role) {
    if (role !== Role.COACH && role !== Role.HEAD_COACH) {
      throw new ForbiddenException(
        "Only coaches and head coaches can view course academic records",
      );
    }

    const conditions: string[] = [
      `(
      (
        e.attempts_enabled = FALSE
        AND e.status = 'COMPLETED'
        AND ear.attempt_id IS NULL
      )
      OR
      (
        e.attempts_enabled = TRUE
        AND at.id IS NOT NULL
        AND at.status = 'COMPLETED'
        AND at.mode = 'exam'
        AND ear.attempt_id = at.id
      )
    )`,
    ];

    const parameters: number[] = [];

    if (role === Role.COACH) {
      parameters.push(coachId);
      conditions.push(`e.coach_id = $${parameters.length}`);
    }

    return this.studentsRepository.manager.query(
      `
    SELECT
      s.id AS "studentId",
      s.student_code AS "studentCode",
      s.first_name AS "firstName",
      s.last_name AS "lastName",

      c.id AS "courseId",
      c.name AS "courseName",

      se.id AS "sessionId",
      se.name AS "sessionName",

      co.id AS "coachId",
      co.personnel_code AS "coachPersonnelCode",
      co.first_name AS "coachFirstName",
      co.last_name AS "coachLastName",

      e.id AS "examId",

      at.id AS "attemptId",
      at.attempt_number AS "attemptNumber",

      COALESCE(at.mode, e.mode) AS "mode",

      ea.id AS "examAreaId",
      ea.name AS "examArea",

      ear.score AS "score",
      ear.passed AS "passed",

      COALESCE(at.status, e.status) AS "status",

      COALESCE(at.finished_at, e.finished_at) AS "finishedAt"

    FROM exam_area_results ear

    INNER JOIN exams e
      ON e.id = ear.exam_id

    LEFT JOIN exam_attempts at
      ON at.id = ear.attempt_id
      AND at.exam_id = e.id
      AND at.mode = 'exam'
      AND at.status = 'COMPLETED'

    INNER JOIN students s
      ON s.id = e.student_id

    INNER JOIN exam_areas ea
      ON ea.id = ear.exam_area_id

    INNER JOIN sessions se
      ON se.id = e.session_id

    INNER JOIN courses c
      ON c.id = se.course_id

    INNER JOIN coaches co
      ON co.id = e.coach_id

    WHERE ${conditions.join(" AND ")}

    ORDER BY
      c.id ASC,
      s.last_name ASC,
      COALESCE(at.finished_at, e.finished_at) DESC NULLS LAST,
      e.id DESC,
      at.attempt_number DESC
    `,
      parameters,
    );
  }

  async findByIdForPasswordChange(id: number) {
    return this.studentsRepository
      .createQueryBuilder("student")
      .addSelect("student.passwordHash")
      .where("student.id = :id", { id })
      .getOne();
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    const result = await this.studentsRepository.update(
      { id },
      { passwordHash },
    );

    if (!result.affected) {
      throw new NotFoundException("Student not found");
    }
  }
}
