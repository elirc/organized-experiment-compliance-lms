# Guided Reading Path

## Step 1 - `prisma/schema.prisma`
**Why read this:** This file names the real domain and tells you which relationships the rest of the code has to protect.
**What to look for:** `Organization`, `Assignment`, `Enrollment`, and `Certification`, plus the enums that drive state transitions.
**What to trace:** `src/repositories/courseRepository.ts`, `src/repositories/enrollmentRepository.ts`, and `src/repositories/assignmentRepository.ts` all issue queries against these models.
**What a junior would likely miss:** `Assignment` and `Enrollment` are separate on purpose; collapsing them would make bulk workflows and audit trails much harder.

## Step 2 - `src/types/auth.ts`
**Why read this:** It establishes the auth vocabulary used across routes, services, and docs.
**What to look for:** `UserRole`, `Permission`, and `ActorSession`.
**What to trace:** `src/lib/permissions/policies.ts` consumes `Permission`, and `src/lib/auth/session.ts` returns `ActorSession`.
**What a junior would likely miss:** Auth type definitions shape the whole app; weak or vague types here spread confusion everywhere else.

## Step 3 - `src/lib/auth/session.ts`
**Why read this:** It is the transport-to-domain boundary for identity.
**What to look for:** `getSessionFromRequest()`, `getServerSession()`, and `createActorSession()`.
**What to trace:** `src/lib/api/route.ts` calls `getSessionFromRequest()`, and pages like `src/app/page.tsx` call `getServerSession()`.
**What a junior would likely miss:** Services never parse headers directly; once they do, your core business logic becomes HTTP-coupled.

## Step 4 - `src/lib/permissions/requirePermission.ts`
**Why read this:** This is the centralized authorization gate used by services.
**What to look for:** The role check through `roleCan()` and the organization-membership guard.
**What to trace:** `src/services/courseService.ts`, `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, and `src/services/complianceService.ts` all call it.
**What a junior would likely miss:** Authorization is not only "does this role match"; tenant membership is part of the check too.

## Step 5 - `src/repositories/courseRepository.ts`
**Why read this:** It shows the repository pattern and how tenant scoping is enforced in query code.
**What to look for:** `findCourseById()` and the tenant comments in each `where` clause.
**What to trace:** `src/services/courseService.ts`, `src/services/learningPathService.ts`, and `src/services/assignmentService.ts` all depend on it.
**What a junior would likely miss:** The pre-read before `publishCourse()` is security-critical because the update itself cannot include the tenant filter.

## Step 6 - `src/services/courseService.ts`
**Why read this:** It is a clean example of the service layer owning business rules instead of the route or component.
**What to look for:** `listCourses()`, `createCourse()`, and `publishCourse()`.
**What to trace:** It is called from `src/app/api/courses/route.ts` and `src/app/api/courses/[courseId]/publish/route.ts`, and it calls `src/repositories/courseRepository.ts`.
**What a junior would likely miss:** The learner-only published filter in `listCourses()` is an authorization rule, not a UI convenience.

## Step 7 - `src/services/learningPathService.ts`
**Why read this:** It demonstrates cross-entity validation before writing a join row.
**What to look for:** `addCourseToLearningPath()`, especially the checks on course status, duplicate membership, and `sortOrder`.
**What to trace:** The entry point is `src/app/api/learning-paths/[pathId]/courses/route.ts`, and the writes go through `src/repositories/learningPathRepository.ts`.
**What a junior would likely miss:** Join tables are not simple plumbing when the system has state and tenant rules.

## Step 8 - `src/services/assignmentService.ts`
**Why read this:** It is the best example of transactional workflow logic in the repo.
**What to look for:** `createAssignment()`, especially user validation, target expansion, and the transaction block.
**What to trace:** `src/app/api/assignments/route.ts` calls it, and it calls `userRepository`, `learningPathRepository`, `courseRepository`, `assignmentRepository`, and `enrollmentRepository`.
**What a junior would likely miss:** The "real" work of assignment creation is the enrollment fan-out, not the assignment row itself.

## Step 9 - `src/repositories/enrollmentRepository.ts`
**Why read this:** This file touches the most operationally sensitive records: learner status and due dates.
**What to look for:** `upsertAssignmentEnrollment()`, `findEnrollmentById()`, and `listEnrollmentsForUsers()`.
**What to trace:** `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, and `src/services/complianceService.ts` call it.
**What a junior would likely miss:** Reporting queries are often the most dangerous place for tenant leaks, not just CRUD reads.

## Step 10 - `src/services/enrollmentService.ts`
**Why read this:** It shows explicit state-transition logic and compliance artifact creation.
**What to look for:** `transitionEnrollmentStatus()` and `submitAssessment()`.
**What to trace:** `src/app/api/enrollments/[enrollmentId]/attempt/route.ts` calls it, and it writes through `src/repositories/enrollmentRepository.ts` and `src/repositories/certificationRepository.ts`.
**What a junior would likely miss:** Completion state and certificate issuance must stay in the same transaction or the system becomes internally inconsistent.

## Step 11 - `src/services/complianceService.ts`
**Why read this:** It demonstrates how to build derived reporting without losing track of scope.
**What to look for:** `getTeamCompliance()` and `runComplianceSnapshotJob()`.
**What to trace:** `src/app/api/team/compliance/route.ts` and `src/app/api/internal/jobs/compliance-snapshots/route.ts` call it; it depends on `userRepository`, `enrollmentRepository`, and `complianceRepository`.
**What a junior would likely miss:** Derived summaries are only trustworthy if you can explain exactly which rows they were built from.

## Step 12 - `src/app/api/courses/route.ts`
**Why read this:** After reading the deeper layers, this route shows how intentionally thin a good request entry point should be.
**What to look for:** `GET()` and `POST()` doing only session resolution, validation, and service delegation.
**What to trace:** It calls `requireSession()` and `parseJson()` in `src/lib/api/route.ts`, then `createCourse()` or `listCourses()` in `src/services/courseService.ts`.
**What a junior would likely miss:** Thin routes are a feature; if the route feels too small, that usually means the architecture is doing its job.
