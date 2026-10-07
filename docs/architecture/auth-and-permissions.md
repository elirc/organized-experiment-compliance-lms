# Auth And Permissions

Session resolution starts in `src/lib/auth/session.ts`. `getSessionFromRequest()` reads the demo session token from `x-demo-session`, `x-user-token`, or a `Demo ...` authorization header before any service code runs. Server-rendered pages use `getServerSession()` in the same file.

Role definitions live in `src/types/auth.ts`, and the permission map is centralized in `src/lib/permissions/policies.ts` through `roleCan()`. The actual guard used by services is `requirePermission()` in `src/lib/permissions/requirePermission.ts`. That file does two things:

- It rejects roles that are not allowed for a permission.
- It rejects non-platform actors that do not have an `organizationId`, which makes tenant membership part of authorization rather than an afterthought.

Tenant isolation is explicit and first-class:

- Service files call `requireActorOrganization()` in `src/services/serviceHelpers.ts` before doing tenant-scoped work.
- Repository files such as `src/repositories/courseRepository.ts`, `src/repositories/userRepository.ts`, `src/repositories/learningPathRepository.ts`, and `src/repositories/enrollmentRepository.ts` include `organizationId` in their `where` clauses with inline comments explaining why.
- Sensitive writes that can only key on a unique id, like `courseRepository.publishCourse()` in `src/repositories/courseRepository.ts`, are preceded by a tenant-scoped read in `findCourseById()`. The senior note at the bottom of that file explains why that pre-read is load-bearing.

Platform-level permissions are separated from org-level permissions:

- `PLATFORM_ADMIN` alone can run internal jobs through `jobs:run` in `src/lib/permissions/policies.ts`.
- Org-scoped roles such as `ORG_ADMIN`, `COMPLIANCE_MANAGER`, `COURSE_AUTHOR`, and `LEARNER` must also carry an `organizationId`, enforced in `src/lib/permissions/requirePermission.ts`.

Examples of authorization boundaries:

- Course creation: the request enters `src/app/api/courses/route.ts`, session is required through `requireSession()` in `src/lib/api/route.ts`, and the role check happens inside `createCourse()` in `src/services/courseService.ts` through `requirePermission(actor, "courses:create")`.
- Manager compliance view: `src/app/api/team/compliance/route.ts` calls `complianceService.getTeamCompliance()`, which checks `teamCompliance:read` in `src/services/complianceService.ts` and then narrows visible users with `findManagerTeam()` in `src/repositories/userRepository.ts`.
- Learner assessment submission: `src/app/api/enrollments/[enrollmentId]/attempt/route.ts` calls `submitAssessment()` in `src/services/enrollmentService.ts`, which checks `enrollments:submitAssessment` and then enforces that a learner can only act on their own enrollment.

Exact locations to read (replacing the earlier "approximate" list):

- Session parsing: `src/lib/auth/session.ts:12-27` (`sessionFromToken`, `getSessionFromRequest`) and `:29-35` (`getServerSession`)
- Permission map: `src/lib/permissions/policies.ts:9-23`
- Guard enforcement: `src/lib/permissions/requirePermission.ts:11-19`
- Tenant context resolution: `src/services/serviceHelpers.ts:10-16`
- Tenant-scoped queries: `findCourseById()` at `src/repositories/courseRepository.ts:52-60` and `listEnrollmentsForUsers()` at `src/repositories/enrollmentRepository.ts:82-100`

## The session adapter, quoted

`src/lib/auth/session.ts:12-27`:

```ts
function sessionFromToken(token: string | null): ActorSession | null {
  if (!token) {
    return null;
  }

  return demoSessions[token] ?? null;
}

export async function getSessionFromRequest(request: Request): Promise<ActorSession | null> {
  const token =
    request.headers.get("x-demo-session") ??
    request.headers.get("x-user-token") ??
    request.headers.get("authorization")?.replace("Demo ", "");

  return sessionFromToken(token);
}
```

**Executed** (lines 12-27 sliced from the file, with the real `demoSessions` imported directly):

| Request headers | Resolved role |
| --- | --- |
| `x-demo-session: learner` and `x-user-token: manager` | `LEARNER` - first header wins |
| `authorization: Demo author` | `COURSE_AUTHOR` |
| `authorization: manager` (no prefix) | `COMPLIANCE_MANAGER` - `.replace` is a no-op, the bare token still matches |
| `authorization: Bearer manager` | `null` -> 401 |
| none | `null` -> 401 |
| `x-demo-session: toString` | a *function* (inherited from `Object.prototype`), not `null`; it has no `role`, so `requirePermission()` then throws `Role undefined cannot perform ...` (403). Harmless here, but it shows why lookups keyed by user input should use `Object.hasOwn` or a `Map`. |

All five demo identities belong to the same organization (`org_acme`, `src/lib/auth/demoSessions.ts:12`, `:19`, `:26`, `:33`, `:40`) - executed: the set of `organizationId`s is exactly `{"org_acme"}`. **There is no way to act as a second tenant through the demo adapter**, so tenant isolation can only be demonstrated through tests or a hand-built session.

### Finding - the default identity is the manager

Two fallbacks decide who you are when no cookie is set:

- Server components: `const token = headerStore.get("x-demo-session") ?? cookieStore.get("demo_session")?.value ?? "manager";` (`session.ts:32`).
- Browser fetches: `getDemoSessionToken()` returns `"manager"` both during SSR (`src/lib/api/client.ts:8-10`) and when the `demo_session` cookie is missing (`:17`).

Nothing in the UI sets `demo_session` (grep finds only the two readers). So the "Learner Dashboard" (`src/app/dashboard/learner/page.tsx`) fetches `/api/courses` **as the manager**, and `listCourses()` returns drafts to every non-learner role (`src/services/courseService.ts:31-36`). The learner view shows draft courses unless you set `document.cookie = "demo_session=learner"` by hand. Read from code, not run.

## The permission matrix (executed)

`src/lib/permissions/policies.ts` imports only types, so it was loaded directly and every role was checked against all 9 permissions:

| Permission | PLATFORM_ADMIN | ORG_ADMIN | COMPLIANCE_MANAGER | COURSE_AUTHOR | LEARNER |
| --- | --- | --- | --- | --- | --- |
| `courses:read` | yes | yes | yes | yes | yes |
| `courses:create` | yes | yes | - | yes | - |
| `courses:publish` | yes | yes | - | yes | - |
| `learningPaths:manage` | yes | yes | - | yes | - |
| `assignments:create` | yes | yes | yes | - | - |
| `assignments:cancel` | yes | yes | yes | - | - |
| `teamCompliance:read` | yes | yes | yes | - | - |
| `enrollments:submitAssessment` | yes | yes | yes | - | yes |
| `jobs:run` | yes | - | - | - | - |

(The LEARNER, COMPLIANCE_MANAGER, and COURSE_AUTHOR columns and the PLATFORM_ADMIN total of 9 were asserted directly; the ORG_ADMIN column is read from `policies.ts:10-18`.)

`requirePermission()` was also executed: a LEARNER on `courses:create` throws `Role LEARNER cannot perform courses:create.`; a COURSE_AUTHOR with `organizationId: null` throws `Organization membership is required for tenant-scoped actions.`; a PLATFORM_ADMIN with no organization passes `jobs:run`; and an unknown permission string throws `TypeError` (500), not 403, because `policyMap[permission]` is `undefined` (`policies.ts:22`).

### Finding - assessment submission is not limited to the learner

`src/services/enrollmentService.ts:37-42`:

```ts
  const actorCanActOnEnrollment =
    actor.role !== "LEARNER" || actor.userId === enrollment.userId;

  if (!actorCanActOnEnrollment) {
    throw new ForbiddenError("Learners may only submit assessments for their own enrollments.");
  }
```

The ownership check applies only to `LEARNER`. `enrollments:submitAssessment` also includes `PLATFORM_ADMIN`, `ORG_ADMIN`, and `COMPLIANCE_MANAGER` (`policies.ts:17`; executed). So a compliance manager can `POST /api/enrollments/<anyone's enrollment>/attempt` with `{ "score": 100 }`, and the service marks it `COMPLETED` and issues a `Certification` (`enrollmentService.ts:66-78`) - for any learner in the organization, not just direct reports. The audit row records the manager as `actorUserId` (`:80-90`), so it is traceable, but nothing distinguishes "learner passed" from "manager recorded a pass". The earlier bullet "enforces that a learner can only act on their own enrollment" is accurate but incomplete. *Verified by reading;* the role list was executed.

### Finding - Prisma can scope `update` by tenant; the comment saying it cannot is outdated

`src/repositories/courseRepository.ts:87` says "Prisma update() only keys by unique fields". Since Prisma 5 (this repo depends on `@prisma/client ^6.6.0`, `package.json:14`), `update`'s `where` accepts non-unique filters alongside the unique key, so `where: { id: courseId, organizationId }` is expressible. The pre-read in `findCourseById()` still works; it is just not the only option, and putting `organizationId` in the update itself would remove the read-then-write gap. The same applies to `cancelAssignment()` (`src/repositories/assignmentRepository.ts:39-44`) and `updateEnrollmentAttempt()` (`src/repositories/enrollmentRepository.ts:64-80`). Based on Prisma's documented behaviour; not run.

## Debugging scenarios

**Symptom:** the Learner Dashboard shows `DRAFT` courses. **Where:** `src/lib/api/client.ts:17`, then `courseService.ts:31-34`. **Cause:** no `demo_session` cookie, so the fetch is made as `manager`; only `LEARNER` gets the published-only filter.

**Symptom:** `GET /api/team/compliance` as `org-admin` returns `[]`. **Where:** `src/services/complianceService.ts:44-48`. **Cause:** the team is "users whose `managerId` is me" (`src/repositories/userRepository.ts:22-32`). An org admin with no direct reports gets an empty list; only a `COMPLIANCE_MANAGER` with no reports gets the 403 at `:46-48`.

**Symptom:** every request returns 401 although you send `Authorization: Bearer manager`. **Where:** `session.ts:24`. **Cause:** only the literal prefix `"Demo "` is stripped.

**Symptom:** `POST /api/courses` as `author` returns 500. **Where:** `src/lib/api/response.ts:33-41`. **Cause (most likely):** `user_author` does not exist in the database, so the `authorId` foreign key fails; there is no seed (see `README.md` in this folder).

## Exercises (Goal + Check)

1. **Junior - Goal:** list the permissions a COURSE_AUTHOR has. **Check:** four - `courses:read`, `courses:create`, `courses:publish`, `learningPaths:manage` (matches the executed assertion).
2. **Junior - Goal:** find the only route that does not call `requireSession()`. **Check:** `src/app/api/auth/session/route.ts` (calls `getSessionFromRequest()` directly).
3. **Mid - Goal:** restrict non-learner assessment submission to direct reports or remove it. **Check:** a COMPLIANCE_MANAGER submitting for a learner whose `managerId` is someone else gets 403; the decision is recorded in `policies.ts` or the service with a comment explaining why.
4. **Mid - Goal:** make token lookup prototype-safe. **Check:** `x-demo-session: toString` resolves to `null` and produces 401, not 403.
5. **Senior - Goal:** add a second demo tenant and prove isolation end to end. **Check:** a `demoSessions` entry in `org_beta`, plus a test where that actor requests an `org_acme` enrollment id and receives 404 from `findEnrollmentById()`'s scoped query.
