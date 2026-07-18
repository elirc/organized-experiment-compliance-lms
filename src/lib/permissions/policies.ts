/**
 * What this file does: Centralizes which roles can perform which actions.
 * What calls it: src/lib/permissions/requirePermission.ts and tests.
 * What it calls: Only auth types.
 * What a junior engineer would likely get wrong: Sprinkling role comparisons across pages and routes until authorization becomes inconsistent.
 */
import type { Permission, UserRole } from "@/types/auth";

const policyMap: Record<Permission, UserRole[]> = {
  "courses:read": ["PLATFORM_ADMIN", "ORG_ADMIN", "COMPLIANCE_MANAGER", "COURSE_AUTHOR", "LEARNER"],
  "courses:create": ["PLATFORM_ADMIN", "ORG_ADMIN", "COURSE_AUTHOR"],
  "courses:publish": ["PLATFORM_ADMIN", "ORG_ADMIN", "COURSE_AUTHOR"],
  "learningPaths:manage": ["PLATFORM_ADMIN", "ORG_ADMIN", "COURSE_AUTHOR"],
  "assignments:create": ["PLATFORM_ADMIN", "ORG_ADMIN", "COMPLIANCE_MANAGER"],
  "assignments:cancel": ["PLATFORM_ADMIN", "ORG_ADMIN", "COMPLIANCE_MANAGER"],
  "teamCompliance:read": ["PLATFORM_ADMIN", "ORG_ADMIN", "COMPLIANCE_MANAGER"],
  "enrollments:submitAssessment": ["PLATFORM_ADMIN", "ORG_ADMIN", "COMPLIANCE_MANAGER", "LEARNER"],
  "jobs:run": ["PLATFORM_ADMIN"]
};

export function roleCan(role: UserRole, permission: Permission) {
  return policyMap[permission].includes(role);
}

// ⚠️ SENIOR NOTE: A single source of truth for permission maps makes authorization diffs reviewable instead of hidden in route noise.
