export const roles = [
  "PLATFORM_ADMIN",
  "ORG_ADMIN",
  "COMPLIANCE_MANAGER",
  "COURSE_AUTHOR",
  "LEARNER"
] as const;

export type UserRole = (typeof roles)[number];

export type Permission =
  | "courses:read"
  | "courses:create"
  | "courses:publish"
  | "learningPaths:manage"
  | "assignments:create"
  | "assignments:cancel"
  | "teamCompliance:read"
  | "enrollments:submitAssessment"
  | "jobs:run";

export type ActorSession = {
  userId: string;
  organizationId: string | null;
  role: UserRole;
  email: string;
  name: string;
};
