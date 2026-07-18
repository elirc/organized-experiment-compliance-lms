/**
 * What this file does: Applies learning path business rules, especially around which courses may be added to a path.
 * What calls it: src/app/api/learning-paths/route.ts and src/app/api/learning-paths/[pathId]/courses/route.ts.
 * What it calls: Permission helpers plus course and learning path repositories.
 * What a junior engineer would likely get wrong: Treating path membership as a pure join-table write and forgetting the publish and tenant rules on both sides.
 */
import { ConflictError, NotFoundError, ValidationError } from "@/lib/api/errors";
import { requirePermission } from "@/lib/permissions/requirePermission";
import * as auditLogRepository from "@/repositories/auditLogRepository";
import * as courseRepository from "@/repositories/courseRepository";
import * as learningPathRepository from "@/repositories/learningPathRepository";
import { requireActorOrganization } from "@/services/serviceHelpers";
import type { ActorSession } from "@/types/auth";

type CreateLearningPathInput = {
  title: string;
  slug: string;
  description: string;
  isPublished: boolean;
};

export async function listLearningPaths(actor: ActorSession) {
  requirePermission(actor, "courses:read");
  const organizationId = requireActorOrganization(actor);

  return learningPathRepository.listLearningPathsForOrganization(organizationId);
}

export async function createLearningPath(actor: ActorSession, input: CreateLearningPathInput) {
  requirePermission(actor, "learningPaths:manage");
  const organizationId = requireActorOrganization(actor);
  const existing = await learningPathRepository.listLearningPathsForOrganization(organizationId);

  if (existing.some((path) => path.slug === input.slug)) {
    throw new ConflictError(`A learning path with slug "${input.slug}" already exists.`);
  }

  const path = await learningPathRepository.createLearningPath({
    organizationId,
    ...input
  });

  await auditLogRepository.createAuditLog({
    organizationId,
    actorUserId: actor.userId,
    action: "learningPath.created",
    targetType: "learningPath",
    targetId: path.id
  });

  return path;
}

export async function addCourseToLearningPath(
  actor: ActorSession,
  pathId: string,
  input: { courseId: string; sortOrder: number }
) {
  requirePermission(actor, "learningPaths:manage");
  const organizationId = requireActorOrganization(actor);
  const [path, course] = await Promise.all([
    learningPathRepository.findLearningPathById(organizationId, pathId),
    courseRepository.findCourseById(organizationId, input.courseId)
  ]);

  if (!path) {
    throw new NotFoundError("Learning path not found.");
  }

  if (!course) {
    throw new NotFoundError("Course not found.");
  }

  if (course.status !== "PUBLISHED") {
    throw new ValidationError("Only published courses can be added to a learning path.");
  }

  if (path.courses.some((entry) => entry.courseId === input.courseId)) {
    throw new ConflictError("Course already belongs to this learning path.");
  }

  if (path.courses.some((entry) => entry.sortOrder === input.sortOrder)) {
    throw new ConflictError("sortOrder must be unique within a learning path.");
  }

  const join = await learningPathRepository.addCourseToPath(pathId, input.courseId, input.sortOrder);

  await auditLogRepository.createAuditLog({
    organizationId,
    actorUserId: actor.userId,
    action: "learningPath.courseAdded",
    targetType: "learningPathCourse",
    targetId: join.id,
    metadataJson: JSON.stringify({ learningPathId: pathId, courseId: input.courseId })
  });

  return join;
}

// ⚠️ SENIOR NOTE: Path composition is a cross-entity rule surface; senior reviewers check both entity ownership and learner-readiness before allowing the join.
