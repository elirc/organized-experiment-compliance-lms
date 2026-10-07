# Concepts Demonstrated

## Service Layer
Where to look: `src/services/assignmentService.ts` — `createAssignment()` owns permissions, validation of related records, transaction orchestration, and audit logging.
Also see: `src/services/courseService.ts` for a simpler service that still owns publish rules.
Risk if wrong: Business logic leaks into routes or components, which makes behavior inconsistent and hard to secure.

## Repository Pattern
Where to look: `src/repositories/courseRepository.ts` — `findCourseById()` and `listCoursesForOrganization()` encapsulate Prisma access behind tenant-safe functions.
Also see: `src/repositories/enrollmentRepository.ts` for higher-risk progress and reporting queries.
Risk if wrong: Query behavior becomes duplicated across services, and tenant scoping starts drifting.

## Zod Validation Boundary
Where to look: `src/lib/validation/assignmentSchemas.ts` — `createAssignmentSchema` validates target type and due-date rules before manager writes run.
Also see: `src/lib/api/route.ts` where `parseJson()` applies the schema at the request boundary.
Risk if wrong: Invalid payloads reach the service layer and create malformed or immediately-overdue records.

## Auth Session Flow
Where to look: `src/lib/auth/session.ts` — `getSessionFromRequest()` resolves the acting identity from a request header or demo auth token.
Also see: `src/app/api/auth/session/route.ts` for the small endpoint that exposes the current session shape.
Risk if wrong: Every downstream permission or tenant decision is built on the wrong actor.

## Role-Based Access Control
Where to look: `src/lib/permissions/requirePermission.ts` — `requirePermission()` enforces permission-to-role mapping and organization membership.
Also see: `src/lib/permissions/policies.ts` for the central permission matrix.
Risk if wrong: Forbidden actions become possible even if the UI looks restricted.

## Status Or State Transitions
Where to look: `src/services/enrollmentService.ts` — `transitionEnrollmentStatus()` and `submitAssessment()` decide whether progress moves to `IN_PROGRESS` or `COMPLETED`.
Also see: `src/services/courseService.ts` for the course publish transition from `DRAFT` to `PUBLISHED`.
Risk if wrong: Expired or incomplete work can reappear as compliant, breaking audit integrity.

## Transaction Boundary
Where to look: `src/services/assignmentService.ts` — `createAssignment()` wraps the assignment row, enrollment fan-out, and audit log in `prisma.$transaction()`.
Also see: `src/services/enrollmentService.ts` where completion and certification issuance share a transaction.
Risk if wrong: Partial writes create orphaned assignments, missing enrollments, or certificates that do not match learner state.

## Audit Logging
Where to look: `src/repositories/auditLogRepository.ts` — `createAuditLog()` stores actor, tenant, action, and target.
Also see: `src/services/courseService.ts` and `src/services/enrollmentService.ts` for concrete log events.
Risk if wrong: Incident response and compliance reviews lose the action trail for critical changes.

## Background Job Design
Where to look: `src/services/complianceService.ts` — `runComplianceSnapshotJob()` computes a derived snapshot and persists it through a dedicated repository.
Also see: `src/app/api/internal/jobs/compliance-snapshots/route.ts` for the trigger boundary and platform-only permission.
Risk if wrong: Internal jobs can mutate or expose large amounts of data without clear operational controls.

## Multi-Tenancy
Where to look: `src/services/serviceHelpers.ts` — `requireActorOrganization()` enforces tenant context before service work continues.
Also see: `src/repositories/courseRepository.ts`, `src/repositories/userRepository.ts`, and `src/repositories/enrollmentRepository.ts` for the `organizationId` filters on tenant-owned data.
Risk if wrong: Cross-tenant data leakage becomes possible through guessed IDs or overly broad reporting queries.

## Derived Reporting
Where to look: `src/services/complianceService.ts` — `getTeamCompliance()` computes manager summaries from direct-report enrollments.
Also see: `src/components/assignments/ComplianceOverview.tsx` for how the UI preserves row-level evidence instead of only a rollup percentage.
Risk if wrong: Dashboards become reassuring but misleading, which is worse than a noisy system.

---

# The concepts in the code, quoted and checked

Each section quotes shipped code and says how the claim was checked: **executed** (sliced from the file by line range, or imported directly, and run with `node --experimental-strip-types --test`; 6 tests, all passing) or **read**.

## Service layer: the three-line preamble

`src/services/` exports 14 functions; 11 take an actor, and 10 of those start the same way (the eleventh, `runComplianceSnapshotJob()`, does its own organization check). `publishCourse()` (`src/services/courseService.ts:66-69`):

```ts
export async function publishCourse(actor: ActorSession, courseId: string) {
  requirePermission(actor, "courses:publish");
  const organizationId = requireActorOrganization(actor);
  const course = await courseRepository.findCourseById(organizationId, courseId);
```

Permission, then tenant, then a tenant-scoped read (read across all six service files). Two notes:

- `requirePermission()` already rejects non-platform actors without an organization (`src/lib/permissions/requirePermission.ts:16-18`), and `requireActorOrganization()` rejects *every* actor without one (`src/services/serviceHelpers.ts:10-16`) - including `PLATFORM_ADMIN`. The second check makes the first one's platform exemption meaningless everywhere except `runComplianceSnapshotJob()`, which does its own check (`src/services/complianceService.ts:70-72`).
- **Executed:** `requirePermission({ role: "PLATFORM_ADMIN", organizationId: null }, "jobs:run")` passes; `requireActorOrganization({ organizationId: null })` throws `This action requires an organization-scoped session.`

## Transaction boundary: one service has it, three do not

Two functions use `prisma.$transaction` (`src/services/assignmentService.ts:84`, `src/services/enrollmentService.ts:52`), and both pass `tx` to every repository call inside - the repositories accept a `db: DbClient = prisma` parameter for exactly this (`src/types/database.ts:3`). Everything else writes the entity and its audit row as two separate statements: `createCourse()` (`courseService.ts:48-61`), `publishCourse()` (`:84-93`), `createLearningPath()` (`src/services/learningPathService.ts:38-49`), `addCourseToLearningPath()` (`:86-95`), `cancelAssignment()` (`assignmentService.ts:144-152`), and the snapshot job (`complianceService.ts:80-93`). If the audit insert fails, the change stands without an audit row. Read.

## Repository pattern with injectable client

`findCourseById()` (`src/repositories/courseRepository.ts:52-60`):

```ts
export async function findCourseById(organizationId: string, courseId: string, db: DbClient = prisma) {
  return db.course.findFirst({
    where: {
      // The tenant filter must stay next to the primary key so reviewers can catch leakage immediately.
      organizationId,
      id: courseId
    }
  });
}
```

The `db` parameter is what lets `tests/tenant-isolation.test.ts:15` pass a fake. All 8 repository files follow this signature (read), which is more consistent than repositories that import the client directly.

## Zod validation boundary - and its time-dependence

`createAssignmentSchema` rejects past due dates with `new Date(input.dueDate).getTime() <= Date.now()` (`src/lib/validation/assignmentSchemas.ts:36`). Two consequences:

- The schema is not a pure function of its input: the same payload is valid today and invalid tomorrow. Its test uses a fixed past date (`tests/validation-boundary.test.ts:15`, `"2024-01-01T00:00:00.000Z"`), which is robust; a test using a "future" literal would start failing on that date.
- The service re-validates `itemType`/id pairing (`src/services/assignmentService.ts:43-45`, `:59-61`) although the schema already did (`assignmentSchemas.ts:20-34`). That duplication is deliberate defence for non-HTTP callers.

Not checked anywhere: duplicates in `assigneeUserIds`. `["u1", "u1"]` passes the schema (`.min(1).max(100)`, `:15`), then `findUsersByIds()` returns one user, the length check fails (`assignmentService.ts:36-38`), and the error says "Every assignee must belong to the actor's organization and be active." - a misleading message for a duplicate. Read.

## Role-based access control (executed)

`roleCan()` is one line (`src/lib/permissions/policies.ts:21-23`):

```ts
export function roleCan(role: UserRole, permission: Permission) {
  return policyMap[permission].includes(role);
}
```

Loaded directly (type-only imports) and asserted: LEARNER holds exactly `courses:read` and `enrollments:submitAssessment`; COMPLIANCE_MANAGER holds five permissions; COURSE_AUTHOR four; PLATFORM_ADMIN all nine. The full matrix is in `../architecture/auth-and-permissions.md`, along with the finding that `enrollments:submitAssessment` lets managers and admins complete anyone's training.

## Status transitions (executed)

Quoted and tabulated in `../architecture/domain-model.md`. The short version: the transition function guards only `EXPIRED`, nothing in the codebase ever produces `EXPIRED`, and `COMPLETED` + failing score -> `IN_PROGRESS` (executed).

## Derived reporting (executed)

`summarizeEnrollments()` (`src/services/complianceService.ts:16-39`):

```ts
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
```

Executed on six crafted rows: overdue wins over everything; a `COMPLETED` row expiring within 30 days is *expiring soon*, not compliant; a `COMPLETED` row that expired 10 days ago is **compliant**; `IN_PROGRESS` and `NOT_STARTED` are counted nowhere. Output `{ compliantCount: 2, overdueCount: 1, expiringSoonCount: 1 }`. The "30 days" uses `setDate(getDate() + 30)` in server-local time (`:18-19`).

## Background job design

`runComplianceSnapshotJob()` (`complianceService.ts:68-96`) is triggered by an HTTP `POST` (`src/app/api/internal/jobs/compliance-snapshots/route.ts:11-17`), not by a scheduler; nothing in the repo calls the route. It computes one snapshot for the hard-coded manager `"user_manager"` (`:74`, `:82`). The repository offers `listLatestSnapshotsForOrganization()` (`src/repositories/complianceRepository.ts:24-33`) to read snapshots back, but nothing calls it (grep), so snapshots are written and never shown. The job does not call `expirePastDueEnrollments()` (`src/repositories/enrollmentRepository.ts:102-114`), which is the natural place for it.

## Audit logging

Every audit write goes through `createAuditLog()` (`src/repositories/auditLogRepository.ts:19-30`); `metadataJson` is a `String?` column (`prisma/schema.prisma:233`), filled with `JSON.stringify(...)` by callers - not the `Json` type. There are 8 call sites (grep for `createAuditLog(` in `src/services/`): course created, course published, learning path created, course added to path, assignment created, assignment cancelled, assessment submitted, and the snapshot job. Denied actions are not logged, although the repository header names that as the classic mistake (`auditLogRepository.ts:5`).

## Concept checks (Goal + Check)

1. **Junior - Goal:** find the two transactional service functions. **Check:** `createAssignment()` and `submitAssessment()` - grep `\$transaction` in `src/services/` returns exactly those.
2. **Junior - Goal:** explain why `tests/tenant-isolation.test.ts` needs no database. **Check:** it passes a fake `db` with a `course.findFirst` spy as the third argument (`:15`).
3. **Mid - Goal:** wrap `publishCourse()` and its audit row in one transaction. **Check:** both repository calls receive `tx`; forcing the audit insert to throw leaves the course in `DRAFT`.
4. **Mid - Goal:** reject duplicate assignee ids with a clear message. **Check:** a `.refine` on `assigneeUserIds` (unique) returns 422 with path `["assigneeUserIds"]`.
5. **Senior - Goal:** decide what "compliant" means and encode it once. **Check:** a single function used by both `getTeamCompliance()` and the snapshot job that treats expired certifications and past-due unstarted work explicitly, with a table-driven test covering all five statuses x {no expiry, expiring soon, expired}.
