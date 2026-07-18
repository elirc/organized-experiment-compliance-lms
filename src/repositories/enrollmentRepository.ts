/**
 * What this file does: Stores enrollment records, completion state, and manager-visible learner progress.
 * What calls it: src/services/assignmentService.ts, src/services/enrollmentService.ts, and src/services/complianceService.ts.
 * What it calls: Prisma enrollment queries.
 * What a junior engineer would likely get wrong: Forgetting to scope lookup queries by organizationId and userId together when learner-owned records are involved.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

type UpsertAssignmentEnrollmentInput = {
  organizationId: string;
  userId: string;
  courseId: string;
  assignmentId: string;
  dueDate: Date | null;
};

export async function upsertAssignmentEnrollment(
  input: UpsertAssignmentEnrollmentInput,
  db: DbClient = prisma
) {
  return db.enrollment.upsert({
    where: {
      userId_courseId_assignmentId: {
        userId: input.userId,
        courseId: input.courseId,
        assignmentId: input.assignmentId
      }
    },
    update: {
      dueDate: input.dueDate,
      status: "NOT_STARTED"
    },
    create: {
      organizationId: input.organizationId,
      userId: input.userId,
      courseId: input.courseId,
      assignmentId: input.assignmentId,
      dueDate: input.dueDate,
      source: "ASSIGNED"
    }
  });
}

export async function findEnrollmentById(
  organizationId: string,
  enrollmentId: string,
  db: DbClient = prisma
) {
  return db.enrollment.findFirst({
    where: {
      // Learner progress is tenant-owned and should be filtered before any state transition logic runs.
      organizationId,
      id: enrollmentId
    },
    include: {
      course: true,
      user: true,
      assignment: true
    }
  });
}

export async function updateEnrollmentAttempt(
  enrollmentId: string,
  data: {
    status: "IN_PROGRESS" | "COMPLETED";
    startedAt: Date;
    completedAt: Date | null;
    expiresAt: Date | null;
    certificateIssuedAt: Date | null;
    lastAssessmentScore: number;
  },
  db: DbClient = prisma
) {
  return db.enrollment.update({
    where: { id: enrollmentId },
    data
  });
}

export async function listEnrollmentsForUsers(
  organizationId: string,
  userIds: string[],
  db: DbClient = prisma
) {
  return db.enrollment.findMany({
    where: {
      // Manager reporting joins are a classic data leak hotspot, so the tenant filter stays at the repository boundary.
      organizationId,
      userId: { in: userIds }
    },
    include: {
      user: true,
      course: true,
      certifications: true
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }]
  });
}

export async function expirePastDueEnrollments(organizationId: string, now: Date, db: DbClient = prisma) {
  return db.enrollment.updateMany({
    where: {
      // Background jobs must still be tenant-scoped even when they are system initiated.
      organizationId,
      dueDate: { lt: now },
      status: { in: ["NOT_STARTED", "IN_PROGRESS", "OVERDUE"] }
    },
    data: {
      status: "OVERDUE"
    }
  });
}

// ⚠️ SENIOR NOTE: Status updates on enrollment rows drive compliance reporting, certificates, and due-date workflows, so silent status broadening causes cascading bugs.
