export const courseStatuses = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type CourseStatus = (typeof courseStatuses)[number];

export const assignmentItemTypes = ["COURSE", "LEARNING_PATH"] as const;
export type AssignmentItemType = (typeof assignmentItemTypes)[number];

export const assignmentStatuses = ["ACTIVE", "CANCELLED"] as const;
export type AssignmentStatus = (typeof assignmentStatuses)[number];

export const enrollmentSources = ["SELF_SERVE", "ASSIGNED"] as const;
export type EnrollmentSource = (typeof enrollmentSources)[number];

export const enrollmentStatuses = [
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
  "OVERDUE",
  "EXPIRED"
] as const;

export type EnrollmentStatus = (typeof enrollmentStatuses)[number];
