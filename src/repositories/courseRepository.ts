/**
 * What this file does: Encapsulates course reads and writes, including tenant-scoped fetches used by authoring and assignment flows.
 * What calls it: src/services/courseService.ts, src/services/learningPathService.ts, and src/services/assignmentService.ts.
 * What it calls: Prisma course queries.
 * What a junior engineer would likely get wrong: Looking up a course by id only and assuming IDs are enough protection in a multi-tenant system.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

type CreateCourseInput = {
  organizationId: string;
  authorId: string;
  title: string;
  slug: string;
  description: string;
  category: string;
  estimatedMinutes: number;
  assessmentQuestionCount: number;
  passingScore: number;
  recertificationMonths: number | null;
  awardsCertificate: boolean;
};

export async function listCoursesForOrganization(organizationId: string, db: DbClient = prisma) {
  return db.course.findMany({
    where: {
      // Every org-owned course query must enforce tenant isolation in the repository.
      organizationId
    },
    orderBy: [{ status: "asc" }, { title: "asc" }]
  });
}

export async function createCourse(input: CreateCourseInput, db: DbClient = prisma) {
  return db.course.create({
    data: {
      organizationId: input.organizationId,
      authorId: input.authorId,
      title: input.title,
      slug: input.slug,
      description: input.description,
      category: input.category,
      estimatedMinutes: input.estimatedMinutes,
      assessmentQuestionCount: input.assessmentQuestionCount,
      passingScore: input.passingScore,
      recertificationMonths: input.recertificationMonths,
      awardsCertificate: input.awardsCertificate
    }
  });
}

export async function findCourseById(organizationId: string, courseId: string, db: DbClient = prisma) {
  return db.course.findFirst({
    where: {
      // The tenant filter must stay next to the primary key so reviewers can catch leakage immediately.
      organizationId,
      id: courseId
    }
  });
}

export async function findPublishedCoursesByIds(
  organizationId: string,
  courseIds: string[],
  db: DbClient = prisma
) {
  return db.course.findMany({
    where: {
      // Assignment expansion should never trust incoming IDs from the client without tenant scoping.
      organizationId,
      id: { in: courseIds },
      status: "PUBLISHED"
    }
  });
}

export async function publishCourse(courseId: string, db: DbClient = prisma) {
  return db.course.update({
    where: { id: courseId },
    data: {
      status: "PUBLISHED",
      publishedAt: new Date()
    }
  });
}

// ⚠️ SENIOR NOTE: The pre-read in findCourseById is load-bearing because Prisma update() only keys by unique fields; skip that read and you risk mutating another tenant's row.
