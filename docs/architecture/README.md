# Architecture Overview

This project is a multi-tenant learning management system focused on backend-oriented product engineering. The core workflow is: a request enters an App Router route in `src/app/api/*`, auth is resolved in `src/lib/auth/session.ts`, payload validation happens in `src/lib/validation/*`, business rules live in `src/services/*`, and Prisma queries stay in `src/repositories/*`.

Top-level folders:

- `src/app` contains UI entry points and REST route handlers. Examples: `src/app/api/courses/route.ts` and `src/app/dashboard/manager/page.tsx`.
- `src/components` contains presentation components that call hooks rather than embedding business logic. Examples: `src/components/assignments/ComplianceOverview.tsx` and `src/components/courses/CourseCatalog.tsx`.
- `src/hooks` contains React Query hooks that talk to the API through `src/lib/api/client.ts`.
- `src/lib` contains cross-cutting boundaries: `src/lib/auth/session.ts` for session resolution, `src/lib/permissions/requirePermission.ts` for RBAC enforcement, `src/lib/api/route.ts` for request parsing, and `src/lib/validation/*` for Zod schemas.
- `src/services` is the business layer. `src/services/assignmentService.ts` owns assignment fan-out into enrollments, and `src/services/enrollmentService.ts` owns completion and certification rules.
- `src/repositories` owns all database access. `src/repositories/courseRepository.ts` and `src/repositories/enrollmentRepository.ts` are good starting examples of tenant-scoped queries.
- `prisma/schema.prisma` defines the persistent domain model.
- `tests` contains focused tests for auth, validation, state transitions, and tenant isolation.
- `docs/architecture` explains structure and request movement. `docs/learning` explains how to read the code like a stronger engineer.

## Scope and honesty cap

These guides were expanded about 2.5x overall (5,795 -> ~14,300 words by `wc -w` across all tracked `.md` files), not 5-7x. The repository is 77 tracked files; `src/`, `tests/`, and `prisma/` hold 2,524 lines (`wc -l`): 10 route files, 6 service files, 8 repositories, 4 one-assertion tests. The thin originals - the four architecture docs and the testing rationale - grew roughly 3.5-5x; the long learning docs grew less than 2x, because more would restate the same five services. Every file:line in the added material was checked against the source and every code quote is copied. "Executed" means run with `node --experimental-strip-types --test` (Node 22.16) in a scratch folder outside the repo; "not run: needs deps" means the code imports `next`, `zod`, `@prisma/client`, or `vitest`, and no `node_modules` exists. This pass also repaired 41 em dashes in `request-lifecycle.md` and `concepts-demonstrated.md` that had been stored as an invalid byte sequence (rendered as `�"`).

## Before you run anything: there is no seed

`package.json` has no seed script, and `src/seed/demoSeed.ts` is a plain object describing a dataset (`demoSeed.ts:7-19`); its own header says "No runtime code yet" (`:3`). Meanwhile the demo identities in `src/lib/auth/demoSessions.ts:9-45` use fixed ids (`user_manager`, `user_author`, ...) in organization `org_acme`, and the schema has real foreign keys from `Course.authorId`, `Assignment.assignedByUserId`, and `AuditLog.actorUserId` to `User` (`prisma/schema.prisma:110`, `:161`, `:236`). On an empty database, every write therefore fails with a foreign-key error, which `fromError()` maps to a generic 500 (`src/lib/api/response.ts:33-41`). To use the app you must insert `org_acme` and the five users by hand, with matching ids and `managerId` links for the team view.

## Size and shape, counted

| Layer | Files | Handlers / functions |
| --- | --- | --- |
| `src/app/api/**/route.ts` | 10 | 12 handlers: `GET`+`POST` courses, `GET`+`POST` learning-paths, and one each for course publish, path courses, assignments create, assignment cancel (`PATCH`), enrollment attempt, team compliance, compliance-snapshot job, auth session |
| `src/lib/api/` | 4 | `route.ts` holds `parseJson`, `requireSession`, `runRoute` |
| `src/services/` | 6 | `assignmentService.ts` (157 lines) is the largest |
| `src/repositories/` | 8 | every query that takes `organizationId` puts it in the `where` |
| `tests/` | 4 tests + 1 factory | one `it(...)` each; the factory `buildActor` is used by none of them |

## The route skeleton

All 12 handlers share this shape (`src/app/api/courses/route.ts:20-27`):

```ts
export async function POST(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const input = await parseJson(request, createCourseSchema);
    const course = await courseService.createCourse(actor, input);
    return created(course);
  });
}
```

`runRoute()` (`src/lib/api/route.ts:35-42`) is the only `try/catch`; `requireSession()` (`:25-33`) throws 401; `parseJson()` (`:14-23`) converts Zod failures into a 422 `ValidationError`; the service does permissions. Two exceptions: `GET /api/auth/session` calls `getSessionFromRequest()` directly and returns `{ data: null }` for anonymous callers instead of 401 (`src/app/api/auth/session/route.ts:11-16`), and none of the dynamic routes use a schema for their path params.

Unlike some sibling experiments, dynamic params are handled the Next 15 way: `const { assignmentId } = await context.params;` (`src/app/api/assignments/[assignmentId]/route.ts:17`), matching `next ^15.3.0` in `package.json`.

## Verified findings index

| # | Finding | Evidence | Detailed in |
| --- | --- | --- | --- |
| 1 | Managers and admins can submit assessment scores - and so issue certificates - for any learner in the organization | `src/services/enrollmentService.ts:37-42`; `src/lib/permissions/policies.ts:17` (executed) | `auth-and-permissions.md` |
| 2 | Nothing ever sets `OVERDUE` or `EXPIRED`: the only writer of `OVERDUE` is never called, and no code writes `EXPIRED` | `src/repositories/enrollmentRepository.ts:102-114`; grep | `domain-model.md` |
| 3 | Compliance counts a `COMPLETED` enrollment whose `expiresAt` is already in the past as compliant | `src/services/complianceService.ts:16-39` (executed) | `../learning/concepts-demonstrated.md` |
| 4 | A failed retake downgrades a `COMPLETED` enrollment to `IN_PROGRESS` and clears its expiry, while the old `Certification` row survives | `enrollmentService.ts:17-26`, `:53-64` (transition executed) | `domain-model.md` |
| 5 | `upsertAssignmentEnrollment()`'s update branch is unreachable from `createAssignment()`, so re-assigning a course creates a second enrollment for the same learner | `assignmentService.ts:84-113`; `enrollmentRepository.ts:18-43`; schema `@@unique([userId, courseId, assignmentId])` at `prisma/schema.prisma:191` | `request-lifecycle.md` |
| 6 | Learning-path assignments do not check `LearningPath.isPublished` | `assignmentService.ts:63-73` | `request-lifecycle.md` |
| 7 | Cancelling an assignment leaves its enrollments untouched | `assignmentService.ts:131-155`; repo note at `src/repositories/assignmentRepository.ts:46` | `../learning/flow-traces.md` |
| 8 | Default identity is the manager: pages and the browser client fall back to `"manager"` when no cookie is set | `src/lib/auth/session.ts:32`; `src/lib/api/client.ts:9`, `:17` | `auth-and-permissions.md` |
| 9 | The snapshot job hard-codes `"user_manager"` | `complianceService.ts:74`, `:82` | `../learning/flow-traces.md` |
| 10 | `addMonths()` overflows month ends (Jan 31 + 1 month = Mar 3) | `src/services/serviceHelpers.ts:18-26` (executed) | `domain-model.md` |
| 11 | Slug checks are read-then-insert; a race hits the database unique constraint and returns 500, not 409 | `courseService.ts:42-46`; `prisma/schema.prisma:114` | `request-lifecycle.md` |

## What was executed for this pass

6 tests, all passing, under `node --experimental-strip-types --test`:

- **directly imported** (type-only imports or none): `src/lib/permissions/policies.ts`, `src/lib/auth/demoSessions.ts`, `src/types/auth.ts`;
- **sliced by line range at test time** with a stand-in for `src/lib/api/errors.ts` (which uses TypeScript parameter properties, `errors.ts:8-13`, so Node's strip-only mode refuses it): `requirePermission.ts:11-19`, `session.ts:12-27`, `serviceHelpers.ts:10-26`, `enrollmentService.ts:17-26`, `complianceService.ts:16-39`.

Every tracked `.ts` file also passed a parse check with `stripTypeScriptTypes()` from `node:module` (files that fail only because of parameter properties were counted as parseable). The four Vitest tests were not run: needs deps.

The architectural center of gravity is the service layer, not React. The reason is visible in `src/services/assignmentService.ts` and `src/services/enrollmentService.ts`: the hard problems here are permissions, tenant scoping, state transitions, and transaction boundaries, which need to stay server-side and reviewable.
