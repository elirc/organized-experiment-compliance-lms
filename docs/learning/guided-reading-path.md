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
**What a junior would likely miss:** The pre-read before `publishCourse()` is security-critical because the update itself (`courseRepository.ts:77-85`) is written with `where: { id: courseId }` only. (Correction: the file's note at line 87 says Prisma `update()` "only keys by unique fields"; since Prisma 5 - this repo uses `^6.6.0` - `update` accepts extra non-unique filters such as `organizationId` next to the id, so the tenant filter *could* live in the update itself. Not run.)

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

## Reading budget, by line range

| Step | File | Read | File length |
| --- | --- | --- | --- |
| 1 | `prisma/schema.prisma` | 44-50 (enrollment statuses), 147-211 (assignment, enrollment, certification) | 239 |
| 2 | `src/types/auth.ts` | all | 28 |
| 3 | `src/lib/auth/session.ts` | 12-35 | 51 |
| 4 | `src/lib/permissions/requirePermission.ts` + `policies.ts` | 11-19 + 9-23 | 21 + 25 |
| 5 | `src/repositories/courseRepository.ts` | 52-87 | 87 |
| 6 | `src/services/courseService.ts` | 26-96 | 98 |
| 7 | `src/services/learningPathService.ts` | 54-98 | 100 |
| 8 | `src/services/assignmentService.ts` | 31-129 | 157 |
| 9 | `src/repositories/enrollmentRepository.ts` | 18-43, 82-114 | 116 |
| 10 | `src/services/enrollmentService.ts` | 17-94 | 96 |
| 11 | `src/services/complianceService.ts` | 16-96 | 98 |
| 12 | `src/app/api/courses/route.ts` | 12-27 | 29 |

The listed spans are a subset of the 1,145 lines these files contain in total (`wc -l`).

## What each step looks like, in the code

**Step 2** - permissions are a closed string union (`src/types/auth.ts:11-20`). A typo like `"courses:delete"` is a compile error in typed code - but at runtime (executed) `requirePermission()` with an unknown permission throws `TypeError`, not 403, because `policyMap[permission]` is `undefined`.

**Step 3** - read the fallback, not only the happy path (`src/lib/auth/session.ts:32`):

```ts
  const token = headerStore.get("x-demo-session") ?? cookieStore.get("demo_session")?.value ?? "manager";
```

Every server-rendered page is the manager unless a cookie says otherwise.

**Step 8** - the transaction body is a nested loop of awaited upserts (`src/services/assignmentService.ts:99-113`). With the schema's cap of 100 assignees (`src/lib/validation/assignmentSchemas.ts:15`) and a path of N courses, that is up to 100 x N sequential round trips inside one transaction - fine for a demo, worth a `createMany` in production. Also notice that the upsert key includes the brand-new `assignment.id`, so the upsert can only ever insert.

**Step 10** - the ownership rule is one expression (`src/services/enrollmentService.ts:37-38`):

```ts
  const actorCanActOnEnrollment =
    actor.role !== "LEARNER" || actor.userId === enrollment.userId;
```

Read it as: "learners only for themselves; everyone else with the permission, for anyone in the org."

## Exercise ladder (Goal + Check)

**Junior (steps 1-5)**

1. **Goal:** list the five demo tokens and their roles. **Check:** `platform-admin`, `org-admin`, `manager`, `author`, `learner` (`src/lib/auth/demoSessions.ts:9-45`); all in `org_acme` (executed).
2. **Goal:** run the policy file with no install. **Check:** from the repo root, `node --experimental-strip-types -e "import('./src/lib/permissions/policies.ts').then(m => console.log(m.roleCan('LEARNER','courses:create')))"` prints `false`. It works because `policies.ts` has only `import type` lines; `requirePermission.ts` will not load the same way because its `@/` imports are not resolvable by plain Node and `errors.ts` uses parameter properties.
3. **Goal:** find the model without a tenant column and the service code that compensates. **Check:** `LearningPathCourse`; `learningPathService.ts:61-64` loads both sides with scoped reads.

**Mid (steps 6-10)**

4. **Goal:** list every status `submitAssessment()` can write. **Check:** `IN_PROGRESS` or `COMPLETED` only (`enrollmentRepository.ts:67`); never `OVERDUE` or `EXPIRED`.
5. **Goal:** find the unreachable branch. **Check:** the `update` half of `upsertAssignmentEnrollment()` (`enrollmentRepository.ts:30-33`) when called from `createAssignment()`.
6. **Goal:** find who can complete someone else's training. **Check:** `PLATFORM_ADMIN`, `ORG_ADMIN`, `COMPLIANCE_MANAGER` (`policies.ts:17` plus `enrollmentService.ts:37-38`).

**Senior (steps 11-12)**

7. **Goal:** list everything the compliance dashboard cannot see today. **Check:** past-due work (no `OVERDUE` writer), lapsed certifications (counted compliant), duplicate enrollments from re-assignment (double rows), and cancelled assignments' enrollments (still counted).
8. **Goal:** propose the minimum job that makes the counters honest. **Check:** a scheduled, per-organization job that runs `expirePastDueEnrollments()`, moves lapsed `COMPLETED` rows to `EXPIRED`, and then snapshots *every* manager - not the hard-coded `"user_manager"`.
