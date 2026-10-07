# Load-Bearing Files

## `src/lib/auth/session.ts`
- What it does: Resolves the acting identity for routes and pages.
- What calls it: `src/lib/api/route.ts`, `src/app/page.tsx`, `src/app/dashboard/manager/page.tsx`, `src/app/dashboard/learner/page.tsx`.
- What it calls: `src/lib/auth/demoSessions.ts`.
- What would break or become insecure if this file were wrong: Every protected endpoint could accept the wrong actor or no tenant context.
- What a junior engineer would likely miswrite here: Parsing headers inside services instead of keeping session logic at the boundary.

## `src/lib/permissions/requirePermission.ts`
- What it does: Converts role policy into an actual runtime authorization gate.
- What calls it: `src/services/courseService.ts`, `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, `src/services/complianceService.ts`, `src/services/learningPathService.ts`.
- What it calls: `src/lib/permissions/policies.ts`.
- What would break or become insecure if this file were wrong: Forbidden writes and cross-tenant actions could succeed silently.
- What a junior engineer would likely miswrite here: Checking only role and forgetting that non-platform actors must carry an `organizationId`.

## `src/repositories/courseRepository.ts`
- What it does: Encapsulates tenant-safe course reads and writes.
- What calls it: `src/services/courseService.ts`, `src/services/learningPathService.ts`, `src/services/assignmentService.ts`.
- What it calls: `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Course reads or publishes could leak or mutate another tenant's data.
- What a junior engineer would likely miswrite here: `findCourseById(id)` without `organizationId`.

## `src/services/courseService.ts`
- What it does: Owns course listing visibility, slug conflict rules, and publish readiness.
- What calls it: `src/app/api/courses/route.ts`, `src/app/api/courses/[courseId]/publish/route.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/services/serviceHelpers.ts`, `src/repositories/courseRepository.ts`, `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Learners could see drafts, authors could publish incomplete courses, or audit trails could go missing.
- What a junior engineer would likely miswrite here: Treating "published-only for learners" as a front-end filter.

## `src/services/assignmentService.ts`
- What it does: Turns manager assignment intent into assignment rows plus many enrollment rows.
- What calls it: `src/app/api/assignments/route.ts`, `src/app/api/assignments/[assignmentId]/route.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/repositories/userRepository.ts`, `src/repositories/learningPathRepository.ts`, `src/repositories/courseRepository.ts`, `src/repositories/assignmentRepository.ts`, `src/repositories/enrollmentRepository.ts`, `src/repositories/auditLogRepository.ts`, `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Bulk assignment could create partial data, assign unpublished content, or target users outside the tenant.
- What a junior engineer would likely miswrite here: Skipping the transaction and trusting the client's course list.

## `src/repositories/enrollmentRepository.ts`
- What it does: Stores progress rows and manager-readable learner progress.
- What calls it: `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, `src/services/complianceService.ts`.
- What it calls: `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Compliance reporting, due-date enforcement, and certificate issuance would operate on the wrong rows.
- What a junior engineer would likely miswrite here: Forgetting tenant filters on reporting queries because the query "looks internal."

## `src/services/enrollmentService.ts`
- What it does: Applies assessment outcomes to completion and certificate state.
- What calls it: `src/app/api/enrollments/[enrollmentId]/attempt/route.ts`, `tests/status-transition.test.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/repositories/enrollmentRepository.ts`, `src/repositories/certificationRepository.ts`, `src/repositories/auditLogRepository.ts`, `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Learners could complete expired enrollments or receive certificates without passing.
- What a junior engineer would likely miswrite here: Accepting a client-sent status rather than deriving the next state server-side.

## `src/services/complianceService.ts`
- What it does: Builds manager summaries and snapshot jobs from enrollment data.
- What calls it: `src/app/api/team/compliance/route.ts`, `src/app/api/internal/jobs/compliance-snapshots/route.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/repositories/userRepository.ts`, `src/repositories/enrollmentRepository.ts`, `src/repositories/complianceRepository.ts`, `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Manager dashboards could quietly overexpose org data or undercount risk.
- What a junior engineer would likely miswrite here: Building summaries from all org enrollments before narrowing to the manager's direct reports.

## `src/lib/validation/assignmentSchemas.ts`
- What it does: Defines the request boundary for the highest-risk manager write flow.
- What calls it: `src/app/api/assignments/route.ts`, `tests/validation-boundary.test.ts`.
- What it calls: Zod.
- What would break or become insecure if this file were wrong: Invalid assignments could enter the system and create immediate overdue compliance states or malformed target references.
- What a junior engineer would likely miswrite here: Validating `courseId` and `learningPathId` independently instead of conditioning them on `itemType`.

## `src/app/api/courses/route.ts`
- What it does: Shows the intended route shape for this codebase: auth, validation, service.
- What calls it: Browser clients through `/api/courses`, `tests/auth-permissions.test.ts`.
- What it calls: `src/lib/api/route.ts`, `src/lib/validation/courseSchemas.ts`, `src/services/courseService.ts`.
- What would break or become insecure if this file were wrong: Even good services become awkward to use and test if request entry points are inconsistent.
- What a junior engineer would likely miswrite here: Catching errors manually in each route instead of using the shared response normalization boundary.

## `src/lib/api/route.ts` (added)
- What it does: `parseJson()` (`:14-23`), `requireSession()` (`:25-33`), and `runRoute()` (`:35-42`) - the whole transport layer in 42 lines.
- What calls it: 11 of the 12 route handlers call `requireSession()` inside `runRoute()` (plus `parseJson()` when they take a body); `GET /api/auth/session` uses only `runRoute()`.
- What would break if wrong: if `runRoute()` stopped catching, every thrown `AppError` would become a Next.js 500 page; if `parseJson()` returned `result.data` unconditionally, Zod would stop protecting services.
- What a junior engineer would likely miswrite here: check permissions inside `requireSession()`. The file's own note warns against it (`:44`).

## `src/lib/api/client.ts` (added)
- What it does: adds `x-demo-session` to every browser fetch and unwraps `{ data }` (`:20-36`).
- What would break if wrong: the identity fallback is here - with no `demo_session` cookie, every request is made as `manager` (`:9`, `:17`). This single default decides what the "Learner Dashboard" shows.

## Line anchors for the original entries

| File | Load-bearing lines |
| --- | --- |
| `src/lib/auth/session.ts` | 20-27 (request), 29-35 (server pages, with the `"manager"` fallback at 32) |
| `src/lib/permissions/requirePermission.ts` | 11-19 |
| `src/repositories/courseRepository.ts` | 52-60 (`findCourseById`), 77-85 (`publishCourse`, id-only update) |
| `src/services/courseService.ts` | 31-34 (learner filter), 42-46 (slug check), 75-81 (publish gate) |
| `src/services/assignmentService.ts` | 34-38 (assignee scope), 76-80 (published expansion), 84-128 (transaction) |
| `src/repositories/enrollmentRepository.ts` | 18-43 (upsert), 82-100 (reporting read), 102-114 (uncalled overdue writer) |
| `src/services/enrollmentService.ts` | 17-26 (transition), 37-42 (ownership), 52-93 (transaction) |
| `src/services/complianceService.ts` | 16-39 (summary), 44-48 (team scope), 74 and 82 (hard-coded manager) |
| `src/lib/validation/assignmentSchemas.ts` | 19-43 |
| `src/app/api/courses/route.ts` | 12-27 |

## Corrections and gaps in the original entries

- **`src/services/enrollmentService.ts`** - "Learners could complete expired enrollments" is guarded (`:21-23`), but no code ever sets `EXPIRED` (grep), so the guard protects an unreachable state. The more practical risk is in the other direction: managers and admins can complete anyone's enrollment (`:37-38`), and a failed retake erases a completion (`transitionEnrollmentStatus("COMPLETED", false)` returns `"IN_PROGRESS"` - executed).
- **`src/repositories/enrollmentRepository.ts`** - "due-date enforcement" depends on `expirePastDueEnrollments()` (`:102-114`), which has no caller.
- **`src/services/complianceService.ts`** - "undercount risk" is real and measurable: lapsed certifications are counted as compliant and past-due work is never counted as overdue (executed with crafted rows; see `concepts-demonstrated.md`).
- **`src/services/assignmentService.ts`** - "What calls it" lists `src/app/api/assignments/[assignmentId]/route.ts`; that route calls `cancelAssignment()`, which is outside the transaction and does not touch enrollments (`:131-155`).

## Code that nothing calls

Grep across `src/` and `tests/` for each export:

| Export | Defined at |
| --- | --- |
| `expirePastDueEnrollments` | `src/repositories/enrollmentRepository.ts:102` |
| `listLatestSnapshotsForOrganization` | `src/repositories/complianceRepository.ts:24` |
| `cancelAssignmentSchema` | `src/lib/validation/assignmentSchemas.ts:45` |
| `publishCourseSchema` | `src/lib/validation/courseSchemas.ts:21` |
| `buildActor` (test factory) | `tests/factories/actorFactory.ts:4` |
| `courseStatuses`, `assignmentItemTypes`, `assignmentStatuses`, `enrollmentSources` | `src/types/domain.ts:1`, `:4`, `:7`, `:10` |
| `demoSeedPlan` | `src/seed/demoSeed.ts:7` |

`createActorSession()` (`src/lib/auth/session.ts:37-49`) is reachable only through `buildActor`, so it is effectively unused too. The unused `cancelAssignmentSchema` and `publishCourseSchema` validate ids that the routes take from the URL instead (`await context.params`), so they were superseded rather than forgotten.

## Exercises (Goal + Check)

1. **Junior - Goal:** name a test that would fail if each file in the original list broke. **Check:** only `requirePermission.ts`/`policies.ts` (via the route test), `courseRepository.ts` (`findCourseById` only), `enrollmentService.ts` (`transitionEnrollmentStatus` only), `assignmentSchemas.ts`, and `courses/route.ts` have one.
2. **Mid - Goal:** give `expirePastDueEnrollments()` a caller. **Check:** the snapshot job calls it inside the same organization scope before summarising, and an audit row records how many rows changed.
3. **Senior - Goal:** rank these files by blast radius. **Check:** `session.ts`/`client.ts` (identity for every request, with a default persona), `requirePermission.ts` (every write), and `enrollmentService.ts` (the compliance artifact) lead; justify where `complianceService.ts` sits given that its numbers are what managers act on.
