# Flow Traces

## Flow: Create course
1. `src/app/api/courses/route.ts` - `POST()` handles the request and calls `requireSession()`.
2. `src/lib/api/route.ts` - `requireSession()` resolves the actor; `parseJson()` runs `createCourseSchema`.
3. `src/lib/auth/session.ts` - `getSessionFromRequest()` resolves the demo actor.
4. `src/lib/validation/courseSchemas.ts` - `createCourseSchema.safeParse()` validates the payload.
5. `src/services/courseService.ts` - `createCourse()` applies `requirePermission()`, resolves tenant context, and checks for slug conflicts.
6. `src/lib/permissions/requirePermission.ts` - `requirePermission()` enforces `courses:create`.
7. `src/services/serviceHelpers.ts` - `requireActorOrganization()` enforces tenant context.
8. `src/repositories/courseRepository.ts` - `listCoursesForOrganization()` loads existing tenant courses.
9. `src/repositories/courseRepository.ts` - `createCourse()` inserts the row.
10. `src/repositories/auditLogRepository.ts` - `createAuditLog()` records `course.created`.
11. Returns `201` with the course.

## Flow: Reject learner course creation
1. `src/app/api/courses/route.ts` - `POST()` receives a valid request body from a learner.
2. `src/lib/api/route.ts` - `requireSession()` resolves the learner actor.
3. `src/services/courseService.ts` - `createCourse()` immediately calls `requirePermission(actor, "courses:create")`.
4. `src/lib/permissions/requirePermission.ts` - `requirePermission()` throws `ForbiddenError`.
5. `src/lib/api/response.ts` - `fromError()` turns that into a JSON `403`.
6. Returns `{ error: { code: "FORBIDDEN" } }`.

## Flow: Add published course to learning path
1. `src/app/api/learning-paths/[pathId]/courses/route.ts` - `POST()` handles the request.
2. `src/lib/api/route.ts` - `requireSession()` resolves the actor; `parseJson()` runs `addCourseToPathSchema`.
3. `src/lib/validation/learningPathSchemas.ts` - `addCourseToPathSchema.safeParse()` validates `courseId` and `sortOrder`.
4. `src/services/learningPathService.ts` - `addCourseToLearningPath()` checks `learningPaths:manage`, loads the tenant path and course, and enforces publish and uniqueness rules.
5. `src/repositories/learningPathRepository.ts` - `findLearningPathById()` loads the path and existing path members.
6. `src/repositories/courseRepository.ts` - `findCourseById()` proves the course belongs to the same tenant.
7. `src/repositories/learningPathRepository.ts` - `addCourseToPath()` inserts the join row.
8. `src/repositories/auditLogRepository.ts` - `createAuditLog()` records `learningPath.courseAdded`.
9. Returns `201` with the join row.

## Flow: Bulk assign a learning path
1. `src/app/api/assignments/route.ts` - `POST()` begins assignment creation.
2. `src/lib/api/route.ts` - `requireSession()` resolves the actor; `parseJson()` runs `createAssignmentSchema`.
3. `src/lib/validation/assignmentSchemas.ts` - `createAssignmentSchema.safeParse()` validates item targeting and due date.
4. `src/services/assignmentService.ts` - `createAssignment()` checks `assignments:create`, validates assignees, resolves path courses, and opens a transaction.
5. `src/repositories/userRepository.ts` - `findUsersByIds()` ensures assignees belong to the same organization.
6. `src/repositories/learningPathRepository.ts` - `findLearningPathById()` loads the path and its ordered courses.
7. `src/repositories/courseRepository.ts` - `findPublishedCoursesByIds()` proves each expanded course is publish-ready and tenant-owned.
8. `src/lib/db/prisma.ts` - `prisma.$transaction()` begins the atomic write boundary.
9. `src/repositories/assignmentRepository.ts` - `createAssignment()` stores the assignment record.
10. `src/repositories/enrollmentRepository.ts` - `upsertAssignmentEnrollment()` creates or updates one learner-course row per expansion.
11. `src/repositories/auditLogRepository.ts` - `createAuditLog()` stores `assignment.created`.
12. Returns `201` with the assignment.

## Flow: Submit passing assessment and issue certificate
1. `src/app/api/enrollments/[enrollmentId]/attempt/route.ts` - `POST()` receives a score submission.
2. `src/lib/api/route.ts` - `requireSession()` resolves the actor; `parseJson()` runs `submitAssessmentSchema`.
3. `src/lib/validation/enrollmentSchemas.ts` - `submitAssessmentSchema.safeParse()` validates the score.
4. `src/services/enrollmentService.ts` - `submitAssessment()` checks permission, ensures the learner owns the enrollment, and computes pass/fail.
5. `src/services/enrollmentService.ts` - `transitionEnrollmentStatus()` rejects invalid resurrection from `EXPIRED`.
6. `src/repositories/enrollmentRepository.ts` - `findEnrollmentById()` loads the tenant-owned enrollment and its course.
7. `src/lib/db/prisma.ts` - `prisma.$transaction()` creates the atomic boundary.
8. `src/repositories/enrollmentRepository.ts` - `updateEnrollmentAttempt()` writes status, timestamps, expiry, and score.
9. `src/repositories/certificationRepository.ts` - `createCertification()` writes the certificate if the learner passed.
10. `src/repositories/auditLogRepository.ts` - `createAuditLog()` stores `enrollment.assessmentSubmitted`.
11. Returns `200` with the updated enrollment.

## Flow: Manager compliance dashboard
1. `src/app/dashboard/manager/page.tsx` - renders `ComplianceOverview`.
2. `src/components/assignments/ComplianceOverview.tsx` - calls `useTeamCompliance()`.
3. `src/hooks/useTeamCompliance.ts` - `useTeamCompliance()` fires `GET /api/team/compliance` through `apiFetch()`.
4. `src/lib/api/client.ts` - `apiFetch()` adds the demo session header and parses the response.
5. `src/app/api/team/compliance/route.ts` - `GET()` requires session and delegates to the service.
6. `src/services/complianceService.ts` - `getTeamCompliance()` checks permission, loads direct reports, loads their enrollments, and computes row summaries.
7. `src/repositories/userRepository.ts` - `findManagerTeam()` fetches the manager's direct reports within the tenant.
8. `src/repositories/enrollmentRepository.ts` - `listEnrollmentsForUsers()` loads tenant-scoped progress rows.
9. Returns manager-visible learner summaries to the component.

## Flow: Run compliance snapshot job
1. `src/app/api/internal/jobs/compliance-snapshots/route.ts` - `POST()` receives the internal trigger.
2. `src/lib/api/route.ts` - `requireSession()` resolves the actor.
3. `src/services/complianceService.ts` - `runComplianceSnapshotJob()` checks `jobs:run`, loads the manager team, computes current summary counts, and persists a snapshot.
4. `src/repositories/userRepository.ts` - `findManagerTeam()` returns the scoped team.
5. `src/repositories/enrollmentRepository.ts` - `listEnrollmentsForUsers()` returns the scoped progress rows.
6. `src/repositories/complianceRepository.ts` - `createComplianceSnapshot()` stores the derived snapshot.
7. `src/repositories/auditLogRepository.ts` - `createAuditLog()` records `job.complianceSnapshot.completed`.
8. Returns `200` with the snapshot row.

## Corrections to the flows above

- **Bulk assign a learning path, step 6.** "Loads the path and its ordered courses" is right; it loads *all* members regardless of course status (`src/repositories/learningPathRepository.ts:49-56`). Step 7 is where unpublished members are caught.
- **Bulk assign, step 10.** "Creates or updates" - from this flow it always creates, because the upsert key contains the assignment id generated in step 9 (`src/services/assignmentService.ts:85-107`). See `../architecture/request-lifecycle.md`.
- **Submit passing assessment, steps 5-6.** The repository read (`findEnrollmentById()`, `src/services/enrollmentService.ts:31`) happens *before* the transition check (`:45`), so step 6 precedes step 5.
- **Run compliance snapshot job, step 3.** "Loads the manager team" - specifically the team of the hard-coded user id `"user_manager"` (`src/services/complianceService.ts:74`), whoever the caller is, and the snapshot is stored under that manager (`:82`). The job snapshots one team in one organization per call.

## Line anchors

| Flow | Key lines |
| --- | --- |
| Create course | route `src/app/api/courses/route.ts:20-27`; schema `src/lib/validation/courseSchemas.ts:9-19`; service `src/services/courseService.ts:39-64`; repo `src/repositories/courseRepository.ts:34-50` |
| Reject learner | `src/services/courseService.ts:40` -> `src/lib/permissions/requirePermission.ts:12-14` -> `src/lib/api/response.ts:20-31` |
| Add course to path | route `src/app/api/learning-paths/[pathId]/courses/route.ts:12-23`; service `src/services/learningPathService.ts:54-98`; repo `src/repositories/learningPathRepository.ts:60-73` |
| Bulk assign | route `src/app/api/assignments/route.ts:12-19`; schema `src/lib/validation/assignmentSchemas.ts:9-43`; service `src/services/assignmentService.ts:31-129` |
| Submit assessment | route `src/app/api/enrollments/[enrollmentId]/attempt/route.ts:12-23`; service `src/services/enrollmentService.ts:28-94` |
| Manager dashboard | page `src/app/dashboard/manager/page.tsx:5-20`; component `src/components/assignments/ComplianceOverview.tsx:12-62`; hook `src/hooks/useTeamCompliance.ts:27-32`; service `src/services/complianceService.ts:41-66` |
| Snapshot job | route `src/app/api/internal/jobs/compliance-snapshots/route.ts:11-17`; service `src/services/complianceService.ts:68-96` |

## Flow: What the "Learner Dashboard" actually loads (new)

1. `src/app/dashboard/learner/page.tsx:6` - `getServerSession()` reads header, then cookie `demo_session`, then falls back to `"manager"` (`src/lib/auth/session.ts:32`). The banner in `AppShell` therefore shows "Morgan Manager (COMPLIANCE_MANAGER)" on a fresh browser (`src/components/layout/AppShell.tsx:38-40`).
2. `src/components/courses/CourseCatalog.tsx:12` -> `src/hooks/useCourses.ts:23-28` -> `apiFetch("/api/courses")`.
3. `src/lib/api/client.ts:7-18` - same fallback: no cookie means `x-demo-session: manager`.
4. `src/services/courseService.ts:31-36` - the published-only filter applies to `LEARNER` only, so the manager receives drafts too.
5. `CourseCatalog` renders every course with its status badge (`CourseCatalog.tsx:31`).

So the page titled "Learner Dashboard" demonstrates the manager's view unless you set the cookie yourself. Nothing in the UI sets it (grep for `demo_session` finds only the two readers). Read from code; not run.

## Flow: The compliance numbers, end to end (new)

1. `src/services/complianceService.ts:44` - team = active users whose `managerId` is the caller, in the caller's org (`src/repositories/userRepository.ts:22-32`).
2. `complianceService.ts:50-53` - one query for all their enrollments (`src/repositories/enrollmentRepository.ts:82-100`), including `user`, `course`, and `certifications`.
3. `complianceService.ts:55-65` - per user, `summarizeEnrollments()` (`:16-39`) produces three counters. Each enrollment lands in at most one bucket, checked in this order: `OVERDUE` status -> expiring within 30 days -> `COMPLETED`.
4. `src/components/assignments/ComplianceOverview.tsx:30-32` renders "N compliant | N expiring soon | N overdue" and the row table.

**Executed** (`summarizeEnrollments` sliced from lines 16-39) on six rows:

| Row | Bucket |
| --- | --- |
| `OVERDUE`, expires in 5 days | overdue (status checked first) |
| `COMPLETED`, expires in 10 days | expiring soon - **not** counted as compliant |
| `COMPLETED`, expired 10 days ago | **compliant** |
| `COMPLETED`, no expiry | compliant |
| `IN_PROGRESS` | none |
| `NOT_STARTED` (imagine it is past due) | none |

Result: `{ compliantCount: 2, overdueCount: 1, expiringSoonCount: 1 }`. Two lessons: an already-lapsed certification is reported as compliant (no code moves it to `EXPIRED`, see `../architecture/domain-model.md`), and a past-due `NOT_STARTED` enrollment is invisible in the counters because nothing ever sets `OVERDUE`. The row table still shows such enrollments with their due date, which is the "row-level evidence" the component header argues for (`ComplianceOverview.tsx:7`) - and here it is the only place the problem is visible.

The response also carries every enrollment's full `user` and `course` objects plus `certifications` (`enrollmentRepository.ts:93-97`), while the hook types only `id`, `status`, `dueDate`, and `course.title` (`src/hooks/useTeamCompliance.ts:19-24`). The payload is larger than the UI needs and includes the user rows' email and role fields.

## Exercises (Goal + Check)

1. **Junior - Goal:** trace the 403 for a learner creating a course and name the line that throws. **Check:** `requirePermission.ts:13`.
2. **Junior - Goal:** find which user's team the snapshot job summarises. **Check:** `"user_manager"`, `complianceService.ts:74`.
3. **Mid - Goal:** make the learner dashboard use the learner identity without editing auth. **Check:** set `demo_session=learner` in the browser; the banner shows Lane Learner and only `PUBLISHED` courses appear.
4. **Mid - Goal:** fix the stale-COMPLETED bucket. **Check:** `summarizeEnrollments()` counts a `COMPLETED` row with `expiresAt < now` as non-compliant (a new "expired" counter or the overdue counter), and the executed six-row case changes from 2 compliant to 1.
5. **Senior - Goal:** trim the compliance payload. **Check:** the repository uses `select` for the fields the UI renders, and no user email leaves the API on this route.
