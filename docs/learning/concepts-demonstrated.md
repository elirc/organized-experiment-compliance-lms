# Concepts Demonstrated

## Service Layer
Where to look: `src/services/assignmentService.ts` â€" `createAssignment()` owns permissions, validation of related records, transaction orchestration, and audit logging.
Also see: `src/services/courseService.ts` for a simpler service that still owns publish rules.
Risk if wrong: Business logic leaks into routes or components, which makes behavior inconsistent and hard to secure.

## Repository Pattern
Where to look: `src/repositories/courseRepository.ts` â€" `findCourseById()` and `listCoursesForOrganization()` encapsulate Prisma access behind tenant-safe functions.
Also see: `src/repositories/enrollmentRepository.ts` for higher-risk progress and reporting queries.
Risk if wrong: Query behavior becomes duplicated across services, and tenant scoping starts drifting.

## Zod Validation Boundary
Where to look: `src/lib/validation/assignmentSchemas.ts` â€" `createAssignmentSchema` validates target type and due-date rules before manager writes run.
Also see: `src/lib/api/route.ts` where `parseJson()` applies the schema at the request boundary.
Risk if wrong: Invalid payloads reach the service layer and create malformed or immediately-overdue records.

## Auth Session Flow
Where to look: `src/lib/auth/session.ts` â€" `getSessionFromRequest()` resolves the acting identity from a request header or demo auth token.
Also see: `src/app/api/auth/session/route.ts` for the small endpoint that exposes the current session shape.
Risk if wrong: Every downstream permission or tenant decision is built on the wrong actor.

## Role-Based Access Control
Where to look: `src/lib/permissions/requirePermission.ts` â€" `requirePermission()` enforces permission-to-role mapping and organization membership.
Also see: `src/lib/permissions/policies.ts` for the central permission matrix.
Risk if wrong: Forbidden actions become possible even if the UI looks restricted.

## Status Or State Transitions
Where to look: `src/services/enrollmentService.ts` â€" `transitionEnrollmentStatus()` and `submitAssessment()` decide whether progress moves to `IN_PROGRESS` or `COMPLETED`.
Also see: `src/services/courseService.ts` for the course publish transition from `DRAFT` to `PUBLISHED`.
Risk if wrong: Expired or incomplete work can reappear as compliant, breaking audit integrity.

## Transaction Boundary
Where to look: `src/services/assignmentService.ts` â€" `createAssignment()` wraps the assignment row, enrollment fan-out, and audit log in `prisma.$transaction()`.
Also see: `src/services/enrollmentService.ts` where completion and certification issuance share a transaction.
Risk if wrong: Partial writes create orphaned assignments, missing enrollments, or certificates that do not match learner state.

## Audit Logging
Where to look: `src/repositories/auditLogRepository.ts` â€" `createAuditLog()` stores actor, tenant, action, and target.
Also see: `src/services/courseService.ts` and `src/services/enrollmentService.ts` for concrete log events.
Risk if wrong: Incident response and compliance reviews lose the action trail for critical changes.

## Background Job Design
Where to look: `src/services/complianceService.ts` â€" `runComplianceSnapshotJob()` computes a derived snapshot and persists it through a dedicated repository.
Also see: `src/app/api/internal/jobs/compliance-snapshots/route.ts` for the trigger boundary and platform-only permission.
Risk if wrong: Internal jobs can mutate or expose large amounts of data without clear operational controls.

## Multi-Tenancy
Where to look: `src/services/serviceHelpers.ts` â€" `requireActorOrganization()` enforces tenant context before service work continues.
Also see: `src/repositories/courseRepository.ts`, `src/repositories/userRepository.ts`, and `src/repositories/enrollmentRepository.ts` for the `organizationId` filters on tenant-owned data.
Risk if wrong: Cross-tenant data leakage becomes possible through guessed IDs or overly broad reporting queries.

## Derived Reporting
Where to look: `src/services/complianceService.ts` â€" `getTeamCompliance()` computes manager summaries from direct-report enrollments.
Also see: `src/components/assignments/ComplianceOverview.tsx` for how the UI preserves row-level evidence instead of only a rollup percentage.
Risk if wrong: Dashboards become reassuring but misleading, which is worse than a noisy system.
