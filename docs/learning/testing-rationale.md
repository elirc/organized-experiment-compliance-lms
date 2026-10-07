# Testing Rationale

`tests/auth-permissions.test.ts` - `rejects a learner trying to create a course with 403`

This test matters because course creation is a privileged write and the frontend alone cannot be trusted to block it. The failure mode it guards against is classic: someone hides the button for learners, but the backend route still accepts the request. A more thorough production suite would test every protected permission boundary, not just one route, and would verify both `403` and `401` paths.

`tests/validation-boundary.test.ts` - `rejects assignments with a past due date`

This behavior matters because due dates shape compliance state immediately. If the API accepts past-dated assignments, the system can create instant overdue work and confuse reporting from the first insert. A stronger production suite would test bad combinations of `itemType`, `courseId`, `learningPathId`, oversized assignee lists, and time-zone edge cases around "future" dates.

`tests/status-transition.test.ts` - `rejects moving an expired enrollment directly to completed`

This test protects a subtle workflow bug: invalid state resurrection. Without it, a learner or admin could bypass the intended recertification path and make expired training appear compliant again. A fuller suite would cover every allowed and disallowed transition, plus the coupled certificate side effects for passing and failing assessments.

`tests/tenant-isolation.test.ts` - `includes organizationId when looking up a course by id`

This is the highest-severity safety test in the repo because the biggest real SaaS failure here is cross-tenant access through a guessed identifier. The test is intentionally small and direct: it verifies the repository includes `organizationId` in the query shape. A more production-grade suite would add integration tests that seed multiple tenants and prove no cross-tenant reads or writes can succeed through API routes or service calls.

## The suite, counted, and what it needs

Four `it(...)` cases in four files, plus one unused factory (`tests/factories/actorFactory.ts`, whose `buildActor` no test imports). The runner is `vitest run` with a Node environment and the `@` alias (`vitest.config.ts:4-13`). Note that `globals` is not enabled, so each test imports `describe`/`it`/`expect` explicitly - which they do. **None was run for this pass: needs deps** (no `node_modules`).

| Test file | What it imports | Needs a generated Prisma client? |
| --- | --- | --- |
| `tests/auth-permissions.test.ts` | the real `POST` from `src/app/api/courses/route.ts` | yes - the route imports `courseService` -> `courseRepository` -> `src/lib/db/prisma.ts`, which runs `new PrismaClient()` at import (`prisma.ts:14`), even though the learner is rejected before any query |
| `tests/validation-boundary.test.ts` | `createAssignmentSchema` (Zod only) | no |
| `tests/status-transition.test.ts` | `transitionEnrollmentStatus` from `src/services/enrollmentService.ts` | yes - the module imports `prisma` at top level (`enrollmentService.ts:8`) |
| `tests/tenant-isolation.test.ts` | `findCourseById` with a fake `db` | yes - `courseRepository.ts:7` imports the client even though the fake is used |

## What each test actually proves

**Auth test** (`tests/auth-permissions.test.ts:6-32`). It builds a real `Request` with `x-demo-session: learner` and a *valid* body, calls the exported `POST`, and asserts `403` plus `error.code === "FORBIDDEN"`. Path: `runRoute` -> `requireSession` (`src/lib/api/route.ts:25-33`) -> `parseJson` passes -> `createCourse()` -> `requirePermission()` throws (`src/lib/permissions/requirePermission.ts:12-14`). A valid body is essential: with an invalid one the route returns 422 before reaching the permission check, because validation runs first (`src/app/api/courses/route.ts:22-24`). The scratch suite reproduced the same rejection message by slicing `requirePermission.ts:11-19` with the real `policies.ts`.

**Validation test** (`tests/validation-boundary.test.ts:6-19`). Uses a fixed past date (`"2024-01-01T00:00:00.000Z"`), so it stays green over time even though the rule compares against `Date.now()` (`src/lib/validation/assignmentSchemas.ts:36`). It asserts only `success === false`, so it would also pass if the payload failed for another reason; asserting the issue path `["dueDate"]` would pin it.

**Transition test** (`tests/status-transition.test.ts:6-11`). Asserts the exact error message for `EXPIRED -> pass`. Executed in scratch alongside five more cases, including two the suite does not cover: `EXPIRED` + fail also throws (with a message about "completed"), and `COMPLETED` + fail returns `IN_PROGRESS`. Note that no production code ever sets `EXPIRED`, so this test guards a state the app cannot currently reach.

**Isolation test** (`tests/tenant-isolation.test.ts:6-23`). Asserts the exact `where` object passed to `findFirst`. Strong for this one function; it does not cover the other tenant-scoped functions (`findLearningPathById`, `findEnrollmentById`, `findAssignmentById`, `findUsersByIds`, `findManagerTeam`, `listEnrollmentsForUsers`) or the id-only updates (`publishCourse`, `cancelAssignment`, `updateEnrollmentAttempt`), which rely on a preceding scoped read.

## What is not tested, ranked

| # | Missing test | Code | Executed in scratch? |
| --- | --- | --- | --- |
| 1 | A COMPLIANCE_MANAGER cannot complete a non-report's enrollment (currently can) | `src/services/enrollmentService.ts:37-42` | role list only |
| 2 | Compliance summary treats lapsed `COMPLETED` as non-compliant (currently compliant) | `src/services/complianceService.ts:16-39` | yes |
| 3 | Re-assigning a course does not duplicate enrollments (currently does) | `src/services/assignmentService.ts:84-113` | no (needs DB) |
| 4 | A failed retake does not erase a completion (currently does) | `enrollmentService.ts:17-26`, `:53-64` | transition only |
| 5 | Unpublished learning paths cannot be assigned (currently can) | `assignmentService.ts:63-71` | no |
| 6 | Duplicate slug race returns 409 (currently 500) | `src/services/courseService.ts:42-52` | no |
| 7 | `addMonths` handles month ends | `src/services/serviceHelpers.ts:18-26` | yes - Jan 31 + 1 = Mar 3 |
| 8 | Unknown permission is 403 (currently `TypeError`/500) | `src/lib/permissions/policies.ts:21-23` | yes |
| 9 | 401 with no session header | `src/lib/api/route.ts:25-33` | yes (session slice returns `null`) |

## The scratch harness, reproducibly

1. **Direct import** of files with only type imports or none: `src/lib/permissions/policies.ts`, `src/lib/auth/demoSessions.ts`, `src/types/auth.ts`.
2. **Line-range slicing at test time** for the rest, with a small stand-in for `src/lib/api/errors.ts` (Node's strip-only mode rejects its constructor parameter properties at `errors.ts:8-13`). Because the test reads the source lines when it runs, edits to the shipped code are what get tested.
3. **Run:** `node --experimental-strip-types --test` -> **6 tests, 6 pass, 0 fail** (policy matrix, `requirePermission`, session token resolution, enrollment transition, `addMonths` + `requireActorOrganization`, compliance summary).

## Exercises (Goal + Check)

1. **Junior - Goal:** add the 401 case to the auth test file. **Check:** a request with no session header to `POST /api/courses` returns 401 and `error.code === "UNAUTHORIZED"`.
2. **Junior - Goal:** pin the validation test to its reason. **Check:** it asserts `result.error.flatten().fieldErrors.dueDate` is defined.
3. **Mid - Goal:** write missing test #2 with Vitest. **Check:** export `summarizeEnrollments` (or test through `getTeamCompliance` with mocked repositories) and assert that a `COMPLETED` row with `expiresAt` in the past is not compliant - red today, green after the fix.
4. **Mid - Goal:** use `buildActor` or delete it. **Check:** either a test imports it, or the file is removed and nothing breaks.
5. **Senior - Goal:** design the two-tenant integration suite. **Check:** it seeds `org_acme` and `org_beta` with overlapping slugs and emails (which `User.email @unique` will force you to confront, `prisma/schema.prisma:72`), and proves 404 for every cross-tenant id on every id-taking route.
