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
