/**
 * What this file does: Owns tenant-safe learning path storage and path-course joins.
 * What calls it: src/services/learningPathService.ts and src/services/assignmentService.ts.
 * What it calls: Prisma learningPath and learningPathCourse queries.
 * What a junior engineer would likely get wrong: Inserting a course into a path without proving both records belong to the same organization.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

type CreateLearningPathInput = {
  organizationId: string;
  title: string;
  slug: string;
  description: string;
  isPublished: boolean;
};

export async function listLearningPathsForOrganization(organizationId: string, db: DbClient = prisma) {
  return db.learningPath.findMany({
    where: {
      // Manager assignment tools should never see paths outside the actor's tenant.
      organizationId
    },
    include: {
      courses: {
        include: {
          course: true
        },
        orderBy: { sortOrder: "asc" }
      }
    },
    orderBy: { title: "asc" }
  });
}

export async function createLearningPath(input: CreateLearningPathInput, db: DbClient = prisma) {
  return db.learningPath.create({
    data: input
  });
}

export async function findLearningPathById(organizationId: string, pathId: string, db: DbClient = prisma) {
  return db.learningPath.findFirst({
    where: {
      // The learning path itself is tenant-owned, so join-table operations start with an org-scoped read.
      organizationId,
      id: pathId
    },
    include: {
      courses: {
        include: {
          course: true
        },
        orderBy: { sortOrder: "asc" }
      }
    }
  });
}

export async function addCourseToPath(
  pathId: string,
  courseId: string,
  sortOrder: number,
  db: DbClient = prisma
) {
  return db.learningPathCourse.create({
    data: {
      learningPathId: pathId,
      courseId,
      sortOrder
    }
  });
}

// ⚠️ SENIOR NOTE: The join row itself has no organizationId, so the service must prove tenant ownership of both sides before this insert runs.
