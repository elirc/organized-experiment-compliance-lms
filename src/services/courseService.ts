/**
 * What this file does: Owns course authoring rules such as permission checks, slug conflicts, and publish readiness.
 * What calls it: src/app/api/courses/route.ts and src/app/api/courses/[courseId]/publish/route.ts.
 * What it calls: Permission helpers, courseRepository, and auditLogRepository.
 * What a junior engineer would likely get wrong: Mixing authoring rules into React forms, leaving the backend unable to protect itself.
 */
import { ConflictError, NotFoundError, ValidationError } from "@/lib/api/errors";
import { requirePermission } from "@/lib/permissions/requirePermission";
import * as auditLogRepository from "@/repositories/auditLogRepository";
import * as courseRepository from "@/repositories/courseRepository";
import { requireActorOrganization } from "@/services/serviceHelpers";
import type { ActorSession } from "@/types/auth";

type CreateCourseInput = {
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

export async function listCourses(actor: ActorSession) {
  requirePermission(actor, "courses:read");
  const organizationId = requireActorOrganization(actor);
  const courses = await courseRepository.listCoursesForOrganization(organizationId);

  if (actor.role === "LEARNER") {
    // Learners should only see published courses; draft visibility is an authoring permission, not a UI concern.
    return courses.filter((course) => course.status === "PUBLISHED");
  }

  return courses;
}

export async function createCourse(actor: ActorSession, input: CreateCourseInput) {
  requirePermission(actor, "courses:create");
  const organizationId = requireActorOrganization(actor);
  const existing = await courseRepository.listCoursesForOrganization(organizationId);

  if (existing.some((course) => course.slug === input.slug)) {
    throw new ConflictError(`A course with slug "${input.slug}" already exists.`);
  }

  const course = await courseRepository.createCourse({
    organizationId,
    authorId: actor.userId,
    ...input
  });

  await auditLogRepository.createAuditLog({
    organizationId,
    actorUserId: actor.userId,
    action: "course.created",
    targetType: "course",
    targetId: course.id,
    metadataJson: JSON.stringify({ slug: input.slug, status: course.status })
  });

  return course;
}

export async function publishCourse(actor: ActorSession, courseId: string) {
  requirePermission(actor, "courses:publish");
  const organizationId = requireActorOrganization(actor);
  const course = await courseRepository.findCourseById(organizationId, courseId);

  if (!course) {
    throw new NotFoundError("Course not found.");
  }

  if (course.status !== "DRAFT") {
    throw new ConflictError("Only draft courses can be published.");
  }

  if (course.assessmentQuestionCount < 1) {
    throw new ValidationError("Published courses must include at least one assessment question.");
  }

  // The publish gate is intentionally strict so assignments never point learners at incomplete content.
  const updated = await courseRepository.publishCourse(courseId);

  await auditLogRepository.createAuditLog({
    organizationId,
    actorUserId: actor.userId,
    action: "course.published",
    targetType: "course",
    targetId: updated.id,
    metadataJson: JSON.stringify({ publishedAt: updated.publishedAt })
  });

  return updated;
}

// ⚠️ SENIOR NOTE: Publish transitions are load-bearing because downstream workflows assume published courses are learner-safe and assignment-ready.
