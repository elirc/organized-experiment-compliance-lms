/**
 * What this file does: Holds demo session identities so the project can teach auth flow without depending on a real SSO provider in this learning workspace.
 * What calls it: src/lib/auth/session.ts and pages that want obvious demo identities.
 * What it calls: Only local types.
 * What a junior engineer would likely get wrong: Treating this as production auth rather than a replaceable adapter boundary.
 */
import type { ActorSession } from "@/types/auth";

export const demoSessions: Record<string, ActorSession> = {
  "platform-admin": {
    userId: "user_platform_admin",
    organizationId: "org_acme",
    role: "PLATFORM_ADMIN",
    email: "platform@example.com",
    name: "Platform Admin"
  },
  "org-admin": {
    userId: "user_org_admin",
    organizationId: "org_acme",
    role: "ORG_ADMIN",
    email: "admin@acme.test",
    name: "Alex Admin"
  },
  manager: {
    userId: "user_manager",
    organizationId: "org_acme",
    role: "COMPLIANCE_MANAGER",
    email: "manager@acme.test",
    name: "Morgan Manager"
  },
  author: {
    userId: "user_author",
    organizationId: "org_acme",
    role: "COURSE_AUTHOR",
    email: "author@acme.test",
    name: "Avery Author"
  },
  learner: {
    userId: "user_learner",
    organizationId: "org_acme",
    role: "LEARNER",
    email: "learner@acme.test",
    name: "Lane Learner"
  }
};
