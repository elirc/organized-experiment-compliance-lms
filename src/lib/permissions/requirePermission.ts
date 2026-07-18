/**
 * What this file does: Enforces role permissions and tenant membership before domain services run.
 * What calls it: Service-layer functions in src/services/* and tests.
 * What it calls: policyMap in policies.ts and typed AppErrors.
 * What a junior engineer would likely get wrong: Checking only the role and forgetting that org-scoped users still need an organization context.
 */
import { ForbiddenError } from "@/lib/api/errors";
import { roleCan } from "@/lib/permissions/policies";
import type { ActorSession, Permission } from "@/types/auth";

export function requirePermission(actor: ActorSession, permission: Permission) {
  if (!roleCan(actor.role, permission)) {
    throw new ForbiddenError(`Role ${actor.role} cannot perform ${permission}.`);
  }

  if (actor.role !== "PLATFORM_ADMIN" && !actor.organizationId) {
    throw new ForbiddenError("Organization membership is required for tenant-scoped actions.");
  }
}

// ⚠️ SENIOR NOTE: Platform-vs-tenant rules belong near permission checks so reviewers can verify access rules before any data query happens.
