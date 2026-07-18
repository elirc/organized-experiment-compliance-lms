/**
 * What this file does: Records sensitive business actions for later review and troubleshooting.
 * What calls it: Service files whenever they create or change key workflow state.
 * What it calls: Prisma auditLog queries.
 * What a junior engineer would likely get wrong: Logging only happy paths and skipping denied or risky state changes that matter most during incident review.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

type AuditLogInput = {
  organizationId: string | null;
  actorUserId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  metadataJson?: string;
};

export async function createAuditLog(input: AuditLogInput, db: DbClient = prisma) {
  return db.auditLog.create({
    data: {
      organizationId: input.organizationId,
      actorUserId: input.actorUserId,
      action: input.action,
      targetType: input.targetType,
      targetId: input.targetId,
      metadataJson: input.metadataJson
    }
  });
}

// ⚠️ SENIOR NOTE: Audit logging should capture who acted and which tenant was affected, or your incident trail becomes nearly useless.
