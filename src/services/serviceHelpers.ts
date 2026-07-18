/**
 * What this file does: Holds small service-layer invariants shared across business modules, like tenant resolution and date math.
 * What calls it: Multiple service files in src/services/*.
 * What it calls: AppErrors and auth types.
 * What a junior engineer would likely get wrong: Letting every service invent its own tenant guard until the rules drift apart.
 */
import { ForbiddenError } from "@/lib/api/errors";
import type { ActorSession } from "@/types/auth";

export function requireActorOrganization(actor: ActorSession) {
  if (!actor.organizationId) {
    throw new ForbiddenError("This action requires an organization-scoped session.");
  }

  return actor.organizationId;
}

export function addMonths(date: Date, months: number | null) {
  if (!months) {
    return null;
  }

  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}

// ⚠️ SENIOR NOTE: Centralizing tenant-context rules reduces the chance of one service quietly becoming less strict than the others.
