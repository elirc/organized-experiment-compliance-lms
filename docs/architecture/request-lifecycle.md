# Request Lifecycle

Request: Create a new course as a course author
1. `src/app/api/courses/route.ts` — `POST()` starts the handler, calls `requireSession()`, and parses the body with `createCourseSchema`.
2. `src/lib/api/route.ts` — `requireSession()` resolves the actor through `getSessionFromRequest()`, and `parseJson()` runs Zod validation.
3. `src/lib/auth/session.ts` — `getSessionFromRequest()` turns the demo header into an `ActorSession`.
4. `src/lib/validation/courseSchemas.ts` — `createCourseSchema` rejects malformed authoring payloads before the service sees them.
5. `src/services/courseService.ts` — `createCourse()` checks `courses:create`, resolves `organizationId`, rejects slug conflicts, and decides the audit payload.
6. `src/repositories/courseRepository.ts` — `listCoursesForOrganization()` checks for duplicate slugs inside the tenant, then `createCourse()` inserts the row.
7. `src/repositories/auditLogRepository.ts` — `createAuditLog()` records `course.created`.
8. Returns `201` with the created course shape.

Request: Bulk assign a learning path to multiple learners
1. `src/app/api/assignments/route.ts` — `POST()` requires session and parses `createAssignmentSchema`.
2. `src/lib/api/route.ts` — `requireSession()` and `parseJson()` enforce auth presence and payload shape.
3. `src/lib/validation/assignmentSchemas.ts` — `createAssignmentSchema` enforces target type rules and future due dates.
4. `src/services/assignmentService.ts` — `createAssignment()` checks `assignments:create`, proves assignees belong to the tenant, resolves either one course or many courses from a learning path, and opens a transaction.
5. `src/repositories/userRepository.ts` — `findUsersByIds()` filters assignees by `organizationId`.
6. `src/repositories/learningPathRepository.ts` — `findLearningPathById()` loads the path and its published-course members.
7. `src/repositories/courseRepository.ts` — `findPublishedCoursesByIds()` proves every expanded course is tenant-owned and publish-ready.
8. `src/repositories/assignmentRepository.ts` — `createAssignment()` stores the manager intent row.
9. `src/repositories/enrollmentRepository.ts` — `upsertAssignmentEnrollment()` creates or refreshes one learner-course enrollment per expansion target.
10. `src/repositories/auditLogRepository.ts` — `createAuditLog()` records `assignment.created`.
11. Returns `201` with the assignment shape.

Request: Submit an assessment and issue a certificate
1. `src/app/api/enrollments/[enrollmentId]/attempt/route.ts` — `POST()` requires session and parses `submitAssessmentSchema`.
2. `src/lib/api/route.ts` — `requireSession()` resolves the actor and `parseJson()` validates the score.
3. `src/lib/validation/enrollmentSchemas.ts` — `submitAssessmentSchema` ensures the score is an integer from 0 to 100.
4. `src/services/enrollmentService.ts` — `submitAssessment()` checks `enrollments:submitAssessment`, proves a learner is acting on their own enrollment, computes pass/fail, derives the next status with `transitionEnrollmentStatus()`, and computes `expiresAt`.
5. `src/repositories/enrollmentRepository.ts` — `findEnrollmentById()` loads the tenant-owned enrollment, course, and learner row before the transition.
6. `src/repositories/enrollmentRepository.ts` — `updateEnrollmentAttempt()` writes completion state, timestamps, and the last score.
7. `src/repositories/certificationRepository.ts` — `createCertification()` stores the compliance artifact if the learner passed and the course awards certificates.
8. `src/repositories/auditLogRepository.ts` — `createAuditLog()` records `enrollment.assessmentSubmitted`.
9. Returns `200` with the updated enrollment shape.

Request: Reject a learner trying to create a course
1. `src/app/api/courses/route.ts` — `POST()` requires session and parses a valid course payload.
2. `src/lib/api/route.ts` — `requireSession()` resolves the learner actor.
3. `src/services/courseService.ts` — `createCourse()` calls `requirePermission(actor, "courses:create")`.
4. `src/lib/permissions/requirePermission.ts` — rejects the actor because `LEARNER` is not allowed for `courses:create`.
5. `src/lib/api/response.ts` — `fromError()` converts the `ForbiddenError` into a JSON `403`.
6. Returns `403` with `{ error: { code: "FORBIDDEN", ... } }`.

## Corrections to the traces above

- **Bulk assign, step 6.** `findLearningPathById()` loads **all** of the path's course members, not only published ones: its `include` has no status filter (`src/repositories/learningPathRepository.ts:42-58`). The publish check happens one step later, in `findPublishedCoursesByIds()` (`src/repositories/courseRepository.ts:62-75`), and the service compares counts (`src/services/assignmentService.ts:76-80`). So a path containing one draft course cannot be assigned at all - the whole request fails with 422.
- **Bulk assign, step 9.** "Creates or refreshes" - in practice it only ever creates. See the finding below.
- **Create course, step 6.** The duplicate-slug check loads *every* course in the tenant (`listCoursesForOrganization()`, `courseRepository.ts:24-32`) and searches in memory (`src/services/courseService.ts:42-46`). See the race finding below.
- **Submit assessment, steps 4-5.** The order inside `submitAssessment()` is: permission (`src/services/enrollmentService.ts:29`), tenant (`:30`), `findEnrollmentById()` (`:31`), ownership (`:37-42`), pass/fail and transition (`:44-45`), expiry (`:47-50`), then the transaction (`:52-93`). The repository read comes before the computations, not after.
- **Every trace, "Returns 201/200".** The JSON body is wrapped: `{ data: ... }` (`src/lib/api/response.ts:11-17`), and errors are `{ error: { code, message, details } }` (`:19-31`).

## Line anchors

| Step | File:lines |
| --- | --- |
| session | `src/lib/api/route.ts:25-33` -> `src/lib/auth/session.ts:20-27` |
| body validation | `src/lib/api/route.ts:14-23` |
| error boundary | `src/lib/api/route.ts:35-42` -> `src/lib/api/response.ts:19-42` |
| create course | `src/app/api/courses/route.ts:20-27` -> `src/services/courseService.ts:39-64` -> `src/repositories/courseRepository.ts:34-50` |
| bulk assign | `src/app/api/assignments/route.ts:12-19` -> `src/services/assignmentService.ts:31-129` |
| assessment | `src/app/api/enrollments/[enrollmentId]/attempt/route.ts:12-23` -> `src/services/enrollmentService.ts:28-94` |
| learner rejection | `src/lib/permissions/requirePermission.ts:12-14` |
| audit write | `src/repositories/auditLogRepository.ts:19-30` |

## Error mapping

| Thrown | Status | Where |
| --- | --- | --- |
| `UnauthorizedError` | 401 | `requireSession()` (`route.ts:29`) |
| `ForbiddenError` | 403 | `requirePermission()`, `requireActorOrganization()` (`src/services/serviceHelpers.ts:12`), ownership checks |
| `NotFoundError` | 404 | scoped lookups returning `null` in every service |
| `ConflictError` | 409 | duplicate slugs/path members, non-draft publish, non-active cancel, expired transition |
| `ValidationError` | **422** | `parseJson()` (`route.ts:19`) and service-level rules (e.g. `assignmentService.ts:37`) |
| anything else | 500 | Prisma errors (foreign key, unique), malformed JSON in `request.json()` (`route.ts:15`), `TypeError` |

Note that `ValidationError` is used for two different things: malformed requests (Zod) and business-rule rejections ("Assignments can only target published courses", `assignmentService.ts:54`). Clients cannot tell them apart by status; `error.details` is present only for the Zod case.

## Finding - re-assigning a course duplicates enrollments instead of refreshing them

`createAssignment()` creates a **new** assignment row and then upserts enrollments keyed by that new id (`src/services/assignmentService.ts:84-113`):

```ts
  return prisma.$transaction(async (tx) => {
    const assignment = await assignmentRepository.createAssignment(
```

```ts
        await enrollmentRepository.upsertAssignmentEnrollment(
          {
            organizationId,
            userId: user.id,
            courseId,
            assignmentId: assignment.id,
            dueDate
          },
          tx
        );
```

The upsert's key is `userId_courseId_assignmentId` (`src/repositories/enrollmentRepository.ts:23-29`), and `assignment.id` was generated a moment earlier in the same transaction, so a matching row cannot exist. The `update` branch (`:30-33`, which would reset the status to `NOT_STARTED` and refresh the due date) is unreachable from this code path. Assigning "Forklift Safety" to the same learner twice - say, an annual recertification campaign - produces two enrollments. The manager dashboard then lists both (`listEnrollmentsForUsers()` has no de-duplication, `enrollmentRepository.ts:82-100`), and a completed old one counts as compliant next to the new `NOT_STARTED` one. *Verified by reading;* not run (needs Prisma).

## Finding - unpublished learning paths can be assigned

`LearningPath.isPublished` exists (`prisma/schema.prisma:124`) and is settable at creation (`src/lib/validation/learningPathSchemas.ts:13`), but `createAssignment()` checks only that the path exists and is non-empty (`assignmentService.ts:63-71`). The courses inside must be published; the path itself need not be. Nothing ever changes `isPublished` after creation (grep), so a path created with `isPublished: false` stays unpublished and assignable.

## Finding - the slug check is read-then-insert

`createCourse()` lists all tenant courses, checks for the slug in memory, then inserts (`courseService.ts:42-52`). Two concurrent requests with the same slug both pass the check; the second insert hits `@@unique([organizationId, slug])` (`prisma/schema.prisma:114`), Prisma throws a unique-constraint error, and `fromError()` returns **500**, not the intended 409. `createLearningPath()` has the same shape (`src/services/learningPathService.ts:32-41`), and so does the sortOrder/duplicate check in `addCourseToLearningPath()` against `@@unique([learningPathId, sortOrder])` (`schema.prisma:143-144`). The fix is to catch the unique-violation code and map it to `ConflictError`, which also removes the need to load every course just to check one slug.

## Request: Cancel an assignment (new trace)

1. `src/app/api/assignments/[assignmentId]/route.ts:11-21` - `requireSession`, then `await context.params` (no body, no schema).
2. `src/services/assignmentService.ts:131-134` - `assignments:cancel`, tenant, scoped `findAssignmentById()` (`src/repositories/assignmentRepository.ts:29-37`).
3. `assignmentService.ts:140-142` - only `ACTIVE` can be cancelled, else 409.
4. `assignmentRepository.ts:39-44` - `update({ where: { id } })`, after the scoped pre-read.
5. `assignmentService.ts:146-152` - audit row, **outside** any transaction.
6. Returns `200` with the cancelled assignment.

What does not happen: the assignment's enrollments are not cancelled, re-dated, or hidden. The repository's own note says so (`assignmentRepository.ts:46`: "Assignment status alone does not revoke access"). Learners keep the enrollments and the manager view keeps counting them.

## Debugging scenarios

**Symptom:** a learner appears twice for the same course on the manager dashboard. **Where:** `assignmentService.ts:99-112`. **Cause:** two assignments targeted the same course; each creates its own enrollment.

**Symptom:** `POST /api/assignments` for a learning path returns 422 "Assignments may only expand to published courses inside the same organization." **Where:** `assignmentService.ts:76-80`. **Cause:** some course in the path is not `PUBLISHED`. The API cannot produce that state - drafts are rejected when added to a path (`learningPathService.ts:74-76`) and no code unpublishes or archives a course - so look for rows edited directly in the database. (A path from another tenant does not reach this line: `findLearningPathById()` returns `null` first and you get 404.)

**Symptom:** creating two courses quickly with the same slug: one 201, one 500. **Where:** `courseService.ts:42-46`, `schema.prisma:114`. **Cause:** the race above.

**Symptom:** a `POST` with a non-JSON body returns 500. **Where:** `route.ts:15`. **Cause:** `request.json()` throws a `SyntaxError`, which is not an `AppError`.

## Exercises (Goal + Check)

1. **Junior - Goal:** predict the response for `POST /api/courses` as `learner` with an invalid body. **Check:** 422 - `parseJson()` runs before the service's permission check (`courses/route.ts:22-24`), so validation wins over authorization here.
2. **Junior - Goal:** find where the `{ data: ... }` envelope is added. **Check:** `response.ts:12` (`ok`) and `route.ts:38` (`runRoute` for non-`Response` results).
3. **Mid - Goal:** make re-assignment refresh instead of duplicate. **Check:** decide the natural key (for example `(userId, courseId)` among *active* assignments) and show a test where assigning the same course twice leaves one enrollment with the newer due date.
4. **Mid - Goal:** map unique-constraint errors to 409. **Check:** two concurrent slug creations return 201 and 409; `listCoursesForOrganization()` is no longer called from `createCourse()`.
5. **Senior - Goal:** make cancellation mean something. **Check:** a written rule (delete untouched enrollments? mark them cancelled? keep completed ones?) and the transaction that applies it together with the assignment status and audit row.
