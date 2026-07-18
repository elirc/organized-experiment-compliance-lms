import { createActorSession } from "@/lib/auth/session";
import type { UserRole } from "@/types/auth";

export function buildActor(role: UserRole, organizationId: string | null = "org_acme") {
  return createActorSession({
    userId: `${role.toLowerCase()}_user`,
    organizationId,
    role
  });
}
