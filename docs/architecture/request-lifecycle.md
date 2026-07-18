# Request Lifecycle

Request: Create a new course as a course author
1. `src/app/api/courses/route.ts` â€" `POST()` starts the handler, calls `requireSession()`, and parses the body with `createCourseSchema`.
2. `src/lib/api/route.ts` â€" `requireSession()` resolves the actor through `getSessionFromRequest()`, and `parseJson()` runs Zod validation.
3. `src/lib/auth/session.ts` â€" `getSessionFromRequest()` turns the demo header into an `ActorSession`.
4. `src/lib/validation/courseSchemas.ts` â€" `createCourseSchema` rejects malformed authoring payloads before the service sees them.
5. `src/services/courseService.ts` â€" `createCourse()` checks `courses:create`, resolves `organizationId`, rejects slug conflicts, and decides the audit payload.
6. `src/repositories/courseRepository.ts` â€" `listCoursesForOrganization()` checks for duplicate slugs inside the tenant, then `createCourse()` inserts the row.
7. `src/repositories/auditLogRepository.ts` â€" `createAuditLog()` records `course.created`.
8. Returns `201` with the created course shape.

Request: Bulk assign a learning path to multiple learners
1. `src/app/api/assignments/route.ts` â€" `POST()` requires session and parses `createAssignmentSchema`.
2. `src/lib/api/route.ts` â€" `requireSession()` and `parseJson()` enforce auth presence and payload shape.
3. `src/lib/validation/assignmentSchemas.ts` â€" `createAssignmentSchema` enforces target type rules and future due dates.
4. `src/services/assignmentService.ts` â€" `createAssignment()` checks `assignments:create`, proves assignees belong to the tenant, resolves either one course or many courses from a learning path, and opens a transaction.
5. `src/repositories/userRepository.ts` â€" `findUsersByIds()` filters assignees by `organizationId`.
6. `src/repositories/learningPathRepository.ts` â€" `findLearningPathById()` loads the path and its published-course members.
7. `src/repositories/courseRepository.ts` â€" `findPublishedCoursesByIds()` proves every expanded course is tenant-owned and publish-ready.
8. `src/repositories/assignmentRepository.ts` â€" `createAssignment()` stores the manager intent row.
9. `src/repositories/enrollmentRepository.ts` â€" `upsertAssignmentEnrollment()` creates or refreshes one learner-course enrollment per expansion target.
10. `src/repositories/auditLogRepository.ts` â€" `createAuditLog()` records `assignment.created`.
11. Returns `201` with the assignment shape.

Request: Submit an assessment and issue a certificate
1. `src/app/api/enrollments/[enrollmentId]/attempt/route.ts` â€" `POST()` requires session and parses `submitAssessmentSchema`.
2. `src/lib/api/route.ts` â€" `requireSession()` resolves the actor and `parseJson()` validates the score.
3. `src/lib/validation/enrollmentSchemas.ts` â€" `submitAssessmentSchema` ensures the score is an integer from 0 to 100.
4. `src/services/enrollmentService.ts` â€" `submitAssessment()` checks `enrollments:submitAssessment`, proves a learner is acting on their own enrollment, computes pass/fail, derives the next status with `transitionEnrollmentStatus()`, and computes `expiresAt`.
5. `src/repositories/enrollmentRepository.ts` â€" `findEnrollmentById()` loads the tenant-owned enrollment, course, and learner row before the transition.
6. `src/repositories/enrollmentRepository.ts` â€" `updateEnrollmentAttempt()` writes completion state, timestamps, and the last score.
7. `src/repositories/certificationRepository.ts` â€" `createCertification()` stores the compliance artifact if the learner passed and the course awards certificates.
8. `src/repositories/auditLogRepository.ts` â€" `createAuditLog()` records `enrollment.assessmentSubmitted`.
9. Returns `200` with the updated enrollment shape.

Request: Reject a learner trying to create a course
1. `src/app/api/courses/route.ts` â€" `POST()` requires session and parses a valid course payload.
2. `src/lib/api/route.ts` â€" `requireSession()` resolves the learner actor.
3. `src/services/courseService.ts` â€" `createCourse()` calls `requirePermission(actor, "courses:create")`.
4. `src/lib/permissions/requirePermission.ts` â€" rejects the actor because `LEARNER` is not allowed for `courses:create`.
5. `src/lib/api/response.ts` â€" `fromError()` converts the `ForbiddenError` into a JSON `403`.
6. Returns `403` with `{ error: { code: "FORBIDDEN", ... } }`.
