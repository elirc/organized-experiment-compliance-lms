/**
 * What this file does: Applies learner assessment outcomes to enrollment state and certification issuance.
 * What calls it: src/app/api/enrollments/[enrollmentId]/attempt/route.ts and tests.
 * What it calls: Permission helpers, enrollmentRepository, certificationRepository, audit logs, and date helpers.
 * What a junior engineer would likely get wrong: Letting clients decide completion state instead of deriving it from server-side course rules.
 */
import { ConflictError, ForbiddenError, NotFoundError } from "@/lib/api/errors";
import { prisma } from "@/lib/db/prisma";
import { requirePermission } from "@/lib/permissions/requirePermission";
import * as auditLogRepository from "@/repositories/auditLogRepository";
import * as certificationRepository from "@/repositories/certificationRepository";
import * as enrollmentRepository from "@/repositories/enrollmentRepository";
import { addMonths, requireActorOrganization } from "@/services/serviceHelpers";
import type { ActorSession } from "@/types/auth";
import type { EnrollmentStatus } from "@/types/domain";

export function transitionEnrollmentStatus(
  currentStatus: EnrollmentStatus,
  passedAssessment: boolean
): "IN_PROGRESS" | "COMPLETED" {
  if (currentStatus === "EXPIRED") {
    throw new ConflictError("Expired enrollments cannot transition directly to completed.");
  }

  return passedAssessment ? "COMPLETED" : "IN_PROGRESS";
}

export async function submitAssessment(actor: ActorSession, enrollmentId: string, score: number) {
  requirePermission(actor, "enrollments:submitAssessment");
  const organizationId = requireActorOrganization(actor);
  const enrollment = await enrollmentRepository.findEnrollmentById(organizationId, enrollmentId);

  if (!enrollment) {
    throw new NotFoundError("Enrollment not found.");
  }

  const actorCanActOnEnrollment =
    actor.role !== "LEARNER" || actor.userId === enrollment.userId;

  if (!actorCanActOnEnrollment) {
    throw new ForbiddenError("Learners may only submit assessments for their own enrollments.");
  }

  const passedAssessment = score >= enrollment.course.passingScore;
  const nextStatus = transitionEnrollmentStatus(enrollment.status, passedAssessment);
  const now = new Date();
  const expiresAt =
    passedAssessment && enrollment.course.awardsCertificate
      ? addMonths(now, enrollment.course.recertificationMonths)
      : null;

  return prisma.$transaction(async (tx) => {
    const updated = await enrollmentRepository.updateEnrollmentAttempt(
      enrollment.id,
      {
        status: nextStatus,
        startedAt: enrollment.startedAt ?? now,
        completedAt: passedAssessment ? now : null,
        expiresAt,
        certificateIssuedAt: passedAssessment && enrollment.course.awardsCertificate ? now : null,
        lastAssessmentScore: score
      },
      tx
    );

    if (passedAssessment && enrollment.course.awardsCertificate) {
      await certificationRepository.createCertification(
        {
          organizationId,
          userId: enrollment.userId,
          courseId: enrollment.courseId,
          enrollmentId: enrollment.id,
          issuedAt: now,
          expiresAt
        },
        tx
      );
    }

    await auditLogRepository.createAuditLog(
      {
        organizationId,
        actorUserId: actor.userId,
        action: "enrollment.assessmentSubmitted",
        targetType: "enrollment",
        targetId: enrollment.id,
        metadataJson: JSON.stringify({ score, passedAssessment })
      },
      tx
    );

    return updated;
  });
}

// ⚠️ SENIOR NOTE: Completion state and certificate issuance must move together or downstream compliance dashboards will disagree with learner-visible records.
