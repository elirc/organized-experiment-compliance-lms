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

Approximate locations to read:

- Session parsing: top half of `src/lib/auth/session.ts`
- Permission map: middle of `src/lib/permissions/policies.ts`
- Guard enforcement: top of `src/lib/permissions/requirePermission.ts`
- Tenant context resolution: top of `src/services/serviceHelpers.ts`
- Tenant-scoped queries: `where` clauses across `src/repositories/*.ts`, especially `findCourseById()` and `listEnrollmentsForUsers()`
