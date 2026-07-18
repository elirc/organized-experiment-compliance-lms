/**
 * What this file does: Builds team compliance views and a simple snapshot job for overdue and expiring training.
 * What calls it: src/app/api/team/compliance/route.ts and src/app/api/internal/jobs/compliance-snapshots/route.ts.
 * What it calls: Permission helpers, repositories, and due-date/status logic.
 * What a junior engineer would likely get wrong: Computing manager summaries from all tenant enrollments instead of narrowing to direct reports first.
 */
import { ForbiddenError } from "@/lib/api/errors";
import { requirePermission } from "@/lib/permissions/requirePermission";
import * as auditLogRepository from "@/repositories/auditLogRepository";
import * as complianceRepository from "@/repositories/complianceRepository";
import * as enrollmentRepository from "@/repositories/enrollmentRepository";
import * as userRepository from "@/repositories/userRepository";
import { requireActorOrganization } from "@/services/serviceHelpers";
import type { ActorSession } from "@/types/auth";

function summarizeEnrollments(enrollments: Array<{ status: string; expiresAt: Date | null }>) {
  const now = new Date();
  const soonThreshold = new Date(now);
  soonThreshold.setDate(soonThreshold.getDate() + 30);

  return enrollments.reduce(
    (summary, enrollment) => {
      if (enrollment.status === "OVERDUE") {
        summary.overdueCount += 1;
      } else if (
        enrollment.expiresAt &&
        enrollment.expiresAt <= soonThreshold &&
        enrollment.expiresAt >= now
      ) {
        summary.expiringSoonCount += 1;
      } else if (enrollment.status === "COMPLETED") {
        summary.compliantCount += 1;
      }

      return summary;
    },
    { compliantCount: 0, overdueCount: 0, expiringSoonCount: 0 }
  );
}

export async function getTeamCompliance(actor: ActorSession) {
  requirePermission(actor, "teamCompliance:read");
  const organizationId = requireActorOrganization(actor);
  const team = await userRepository.findManagerTeam(organizationId, actor.userId);

  if (!team.length && actor.role === "COMPLIANCE_MANAGER") {
    throw new ForbiddenError("This manager does not currently have direct reports.");
  }

  const enrollments = await enrollmentRepository.listEnrollmentsForUsers(
    organizationId,
    team.map((user) => user.id)
  );

  return team.map((user) => {
    const userEnrollments = enrollments.filter((enrollment) => enrollment.userId === user.id);
    const summary = summarizeEnrollments(userEnrollments);

    return {
      userId: user.id,
      userName: user.name,
      ...summary,
      enrollments: userEnrollments
    };
  });
}

export async function runComplianceSnapshotJob(actor: ActorSession) {
  requirePermission(actor, "jobs:run");
  if (!actor.organizationId) {
    throw new ForbiddenError("Platform jobs must be run in an explicit organization context for this demo.");
  }

  const team = await userRepository.findManagerTeam(actor.organizationId, "user_manager");
  const enrollments = await enrollmentRepository.listEnrollmentsForUsers(
    actor.organizationId,
    team.map((user) => user.id)
  );
  const summary = summarizeEnrollments(enrollments);
  const snapshot = await complianceRepository.createComplianceSnapshot({
    organizationId: actor.organizationId,
    managerUserId: "user_manager",
    ...summary
  });

  await auditLogRepository.createAuditLog({
    organizationId: actor.organizationId,
    actorUserId: actor.userId,
    action: "job.complianceSnapshot.completed",
    targetType: "complianceSnapshot",
    targetId: snapshot.id,
    metadataJson: JSON.stringify(summary)
  });

  return snapshot;
}

// ⚠️ SENIOR NOTE: Derived compliance reporting should always reveal its input scope, because silent scope broadening makes dashboards look correct while being dangerously wrong.
