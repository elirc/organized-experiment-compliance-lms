# Build Journal

## Stage 1 - Project framing and first decision
Built: The initial architecture direction for a corporate LMS with course authoring, assignments, enrollments, compliance reporting, certifications, and manager views.
Decision: Multi-tenancy is included because this product category is usually sold organization-by-organization, and the most important backend risk is cross-tenant leakage.
Why: The project is meant to teach production habits, and explicit tenant scoping is one of the most valuable habits in this domain.

## Stage 2 - Stack selection
Built: A Next.js, TypeScript, Prisma, PostgreSQL, Tailwind, Zod, React Query, and REST scaffold in `package.json`, `tsconfig.json`, and `prisma/schema.prisma`.
Decision: Prisma over Drizzle, REST over tRPC.
Why: Prisma is better for this relation-heavy learning domain, and REST keeps request boundaries explicit for auth and validation review.

## Stage 3 - Domain model and schema
Built: `prisma/schema.prisma` with `Organization`, `User`, `Course`, `LearningPath`, `Assignment`, `Enrollment`, `Certification`, `ComplianceSnapshot`, and `AuditLog`.
Decision: Separate `Assignment` from `Enrollment`, and separate `Enrollment` from `Certification`.
Why: Manager intent, learner execution, and compliance artifacts are related but not the same lifecycle.

## Stage 4 - Auth, permissions, and tenant boundaries
Built: `src/lib/auth/session.ts`, `src/lib/permissions/policies.ts`, `src/lib/permissions/requirePermission.ts`, and `src/services/serviceHelpers.ts`.
Decision: Auth is a replaceable adapter, but authorization and tenant rules are real and centralized from day one.
Why: It keeps the learning project realistic without requiring a full SSO setup.

## Stage 5 - Repositories and service layer
Built: Repository files in `src/repositories/*` and service files in `src/services/*`.
Decision: Repositories own query shapes; services own permissions, workflows, and transactions.
Why: This separation keeps data access reviewable and business rules testable.

## Stage 6 - API routes and dashboard slices
Built: REST routes in `src/app/api/*`, the manager dashboard, the learner dashboard, React Query hooks, and presentation components.
Decision: Routes stay thin, client hooks stay dumb, and UI components render server decisions instead of recreating them.
Why: The important engineering lessons here are backend boundaries, not clever frontend state management.

## Stage 7 - Testing and learning docs
Built: Focused tests in `tests/*` and code-anchored architecture/learning docs in `docs/*`.
Decision: The tests target failure modes with the highest production impact rather than broad shallow coverage.
Why: This project is meant to teach judgment, not just how to accumulate test count.

## Major Decisions

### Decision 1 - Multi-tenancy strategy
Why this matters: Tenant boundaries are the most important security property in this product category.

Options:
- Single-tenant design
  Pros: Simpler queries and mental model.
  Cons: Not realistic for Workday/Cornerstone-style SaaS and teaches fewer backend safety habits.
- Optional tenant field added later
  Pros: Fastest initial build.
  Cons: Usually forces a painful rewrite because repositories, auth, and permissions were not designed for it.
- First-class multi-tenancy with explicit `organizationId`
  Pros: Realistic, reviewable, secure-by-default, and great for teaching data isolation.
  Cons: More query discipline and more boilerplate in repositories.

Choice: First-class multi-tenancy with explicit `organizationId`.
Why this choice beat the alternatives: It matches the product analogs and teaches the right backend instinct: scope data at the query boundary, not in the UI.
What different engineers notice:
- Junior: "This adds a lot of filters."
- Mid-level: "These filters belong in repositories so we do not forget them."
- Senior: "The real risk is any path that mutates by unique id after a tenant-scoped read."

### Decision 2 - Prisma vs Drizzle
Why this matters: The ORM choice shapes schema readability, relation handling, and how quickly a learner can understand the data model.

Options:
- Prisma
  Pros: Clear schema file, great relation ergonomics, strong fit for entity-rich CRUD products.
  Cons: Less direct SQL control and some unique-update quirks.
- Drizzle
  Pros: Closer-to-SQL ergonomics and fine-grained control.
  Cons: More moving pieces for a learner reading a broad, relation-heavy product.
- Raw SQL plus a query builder
  Pros: Maximum control.
  Cons: Too much incidental complexity for this teaching goal.

Choice: Prisma.
Why this choice beat the alternatives: `prisma/schema.prisma` makes the domain readable quickly, and repository code stays concise enough to focus on architecture rather than query plumbing.
What different engineers notice:
- Junior: "The schema is easier to scan."
- Mid-level: "Repository patterns stay compact and consistent."
- Senior: "We need to watch update-by-unique-id cases and keep tenant pre-reads explicit."

### Decision 3 - REST vs tRPC
Why this matters: The project is teaching how requests move through auth, validation, service, and repository layers.

Options:
- REST
  Pros: Clear transport boundaries, explicit request/response contracts, easy route tracing in docs.
  Cons: Slightly more boilerplate than an end-to-end typed RPC layer.
- tRPC
  Pros: Great type sharing and less client boilerplate.
  Cons: Can blur the transport boundary when the learning goal is to study request flow and backend layering.
- GraphQL
  Pros: Flexible client querying.
  Cons: Overkill for the current learning goal and more surface area for auth and data-shaping complexity.

Choice: REST.
Why this choice beat the alternatives: The required docs like `docs/architecture/request-lifecycle.md` and `docs/learning/flow-traces.md` are much easier to read when each request enters an obvious route file.
What different engineers notice:
- Junior: "The route files make the request path easy to follow."
- Mid-level: "Validation and auth boundaries are more explicit."
- Senior: "Transport explicitness makes security review and future external integrations easier."

### Decision 4 - Route, service, repository separation
Why this matters: This codebase exists to teach where logic should live in a maintainable CRUD product.

Options:
- Fat React components and thin backend
  Pros: Fastest UI iteration at first.
  Cons: Terrible for permissions, workflow integrity, and reusability.
- Fat routes with direct Prisma access
  Pros: Fewer files.
  Cons: Business rules and query logic become tangled and hard to review.
- Thin routes, service layer, repository layer
  Pros: Clear boundaries, focused tests, reusable business logic, and explicit query ownership.
  Cons: More files and more discipline required.

Choice: Thin routes, service layer, repository layer.
Why this choice beat the alternatives: The hardest logic here is operational logic, not HTML, and those rules need stable homes.
What different engineers notice:
- Junior: "There are more files than I expected."
- Mid-level: "The boundaries make it easier to debug and review."
- Senior: "This structure lets us add jobs, exports, and more permissions later without a rewrite."

## PR Slices

### Slice 1 - Schema and project skeleton
Purpose in one sentence: Create the app scaffold, schema, and shared type vocabulary.
Novel logic files: `prisma/schema.prisma`, `src/types/auth.ts`, `src/types/domain.ts`, `src/lib/auth/demoSessions.ts`
Reviewer focus:
- `prisma/schema.prisma` - verify the separation between `Assignment`, `Enrollment`, and `Certification`, especially around the middle of the file where those models are defined.
- `src/types/auth.ts` - verify the permission list matches the product actions we actually expose.
- `src/lib/auth/demoSessions.ts` - verify the placeholder session boundary stays obviously non-production.
Junior reviewer trap: Approving a schema where manager intent and learner progress are collapsed into one table because it "looks simpler."

### Slice 2 - Auth, permissions, and repository boundaries
Purpose in one sentence: Add centralized auth/RBAC and tenant-safe data access helpers.
Novel logic files: `src/lib/auth/session.ts`, `src/lib/permissions/policies.ts`, `src/lib/permissions/requirePermission.ts`, `src/repositories/courseRepository.ts`, `src/repositories/userRepository.ts`, `src/repositories/enrollmentRepository.ts`
Reviewer focus:
- `src/lib/permissions/requirePermission.ts` - verify tenant membership is checked for non-platform roles near the top of the file.
- `src/repositories/courseRepository.ts` - verify `findCourseById()` and the senior note around `publishCourse()`.
- `src/repositories/enrollmentRepository.ts` - verify the `organizationId` filter is present on reporting queries, not just CRUD reads.
Junior reviewer trap: Approving repository methods that accept `organizationId` but fail to actually use it in the query.

### Slice 3 - Course and learning-path authoring
Purpose in one sentence: Build authoring flows and state-transition rules for publish-ready content.
Novel logic files: `src/services/courseService.ts`, `src/services/learningPathService.ts`, `src/app/api/courses/route.ts`, `src/app/api/courses/[courseId]/publish/route.ts`, `src/app/api/learning-paths/[pathId]/courses/route.ts`
Reviewer focus:
- `src/services/courseService.ts` - verify learners only see published courses near `listCourses()` and that `publishCourse()` blocks empty assessments.
- `src/services/learningPathService.ts` - verify unpublished courses cannot be added to a path in the middle of the file.
- `src/app/api/courses/[courseId]/publish/route.ts` - verify the route stays thin and delegates transition logic.
Junior reviewer trap: Approving client-side draft filtering instead of insisting the service owns it.

### Slice 4 - Assignment fan-out and learner completion
Purpose in one sentence: Build the core workflow where managers assign training and learners complete it.
Novel logic files: `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, `src/app/api/assignments/route.ts`, `src/app/api/enrollments/[enrollmentId]/attempt/route.ts`
Reviewer focus:
- `src/services/assignmentService.ts` - verify the transaction starts before the assignment row and enrollments are written together in the middle of the file.
- `src/services/enrollmentService.ts` - verify `transitionEnrollmentStatus()` rejects invalid resurrection near the top and the certificate write shares the transaction lower down.
- `src/app/api/assignments/route.ts` - verify validation happens before the service call.
Junior reviewer trap: Approving a transactionless bulk write because the code "usually succeeds."

### Slice 5 - Compliance reporting, UI wiring, and tests
Purpose in one sentence: Add manager reporting, React Query wiring, focused tests, and learning docs.
Novel logic files: `src/services/complianceService.ts`, `src/app/api/team/compliance/route.ts`, `src/hooks/useTeamCompliance.ts`, `src/components/assignments/ComplianceOverview.tsx`, `tests/auth-permissions.test.ts`, `tests/tenant-isolation.test.ts`
Reviewer focus:
- `src/services/complianceService.ts` - verify team scoping happens before enrollment reads in `getTeamCompliance()`.
- `src/components/assignments/ComplianceOverview.tsx` - verify the UI preserves row-level evidence and does not hide actionable data behind one metric.
- `tests/tenant-isolation.test.ts` - verify the isolation test targets the query shape that matters most.
Junior reviewer trap: Approving a compliance dashboard that looks polished but is built from incorrectly scoped data.

## Retrospective - the journal checked against the code

Each slice above lists "Reviewer focus" items. This section answers them from the code as it stands, citing what was read or run.

### Slice 1

- *"Verify the separation between `Assignment`, `Enrollment`, and `Certification`."* Holds (`prisma/schema.prisma:147-211`). The separation has one sharp edge: `Certification` has no unique key and is never revoked, so it can disagree with its enrollment (see `../architecture/domain-model.md`).
- *"Verify the permission list matches the product actions we actually expose."* Holds: 9 permissions (`src/types/auth.ts:11-20`), each used by at least one service (read). Executed: the matrix in `policies.ts` gives LEARNER exactly two permissions.
- *"Verify the placeholder session boundary stays obviously non-production."* Holds - tokens are role nicknames. Two non-obvious behaviours: identity defaults to `manager` when no cookie is set (`src/lib/auth/session.ts:32`, `src/lib/api/client.ts:17`), and all five identities are in one organization (executed), so multi-tenancy cannot be exercised through the demo adapter.

### Slice 2

- *"Verify tenant membership is checked for non-platform roles near the top of the file."* Holds (`src/lib/permissions/requirePermission.ts:16-18`). In practice `requireActorOrganization()` then also rejects platform admins without an organization (`src/services/serviceHelpers.ts:10-16`; executed).
- *"Verify `findCourseById()` and the senior note around `publishCourse()`."* The pre-read holds. The note's premise ("Prisma update() only keys by unique fields", `src/repositories/courseRepository.ts:87`) is outdated for Prisma 5+, which this repo uses.
- *"Verify the `organizationId` filter is present on reporting queries."* Holds for `listEnrollmentsForUsers()` (`src/repositories/enrollmentRepository.ts:88-92`) and for `expirePastDueEnrollments()` - which nothing calls.

### Slice 3

- *"Verify learners only see published courses near `listCourses()` and that `publishCourse()` blocks empty assessments."* Both hold (`src/services/courseService.ts:31-34`, `:79-81`). But because the browser defaults to the manager identity, the "Learner Dashboard" shows drafts unless the cookie is set.
- *"Verify unpublished courses cannot be added to a path."* Holds (`src/services/learningPathService.ts:74-76`). The path's own `isPublished` flag is never checked by assignment (`src/services/assignmentService.ts:63-71`).
- *"Verify the route stays thin."* Holds for all 10 route files.

### Slice 4

- *"Verify the transaction starts before the assignment row and enrollments are written together."* Holds (`assignmentService.ts:84-128`). Missed: the enrollment upsert's update branch is unreachable from here, so re-assignment duplicates enrollments.
- *"Verify `transitionEnrollmentStatus()` rejects invalid resurrection near the top and the certificate write shares the transaction lower down."* Both hold (`src/services/enrollmentService.ts:21-23`, `:66-78`). Executed: the function also turns `COMPLETED` + failing score into `IN_PROGRESS`.
- *"Verify validation happens before the service call."* Holds (`src/app/api/assignments/route.ts:15-16`).
- *Junior trap, "a transactionless bulk write".* Avoided for create; `cancelAssignment()` is transactionless but is a single-row write plus an audit row.

### Slice 5

- *"Verify team scoping happens before enrollment reads in `getTeamCompliance()`."* Holds (`src/services/complianceService.ts:44-53`).
- *"Verify the UI preserves row-level evidence."* Holds (`src/components/assignments/ComplianceOverview.tsx:38-56`), and it matters more than the journal suggests: because no code sets `OVERDUE`/`EXPIRED`, the row table is the only place past-due work is visible.
- *"Verify the isolation test targets the query shape that matters most."* It targets `findCourseById()`. Arguably `findEnrollmentById()` matters more - it gates the certificate-issuing write - and it has no test.

## What the journal does not record

- **There is no seed.** Stage 7 and the slices never mention how the demo identities' user rows get into the database; `src/seed/demoSeed.ts` is a description, not a script, and every write fails a foreign key on an empty database.
- **Who marks work overdue or expired.** The schema and transition logic assume a job that does; the only candidate (`expirePastDueEnrollments()`) is not wired up.
- **The submit-for-others decision.** Granting `enrollments:submitAssessment` to managers and admins (`src/lib/permissions/policies.ts:17`) is a product decision with audit consequences; it deserves a decision-log entry.

## Exercises (Goal + Check)

1. **Junior - Goal:** verify one Slice 2 item yourself before reading the answer. **Check:** your file:line matches the retrospective's.
2. **Mid - Goal:** write the decision-log entry "Who may record an assessment result". **Check:** at least three options (learner only; learner + direct manager; any privileged role), with the audit and fraud implications of each.
3. **Senior - Goal:** write the Slice 6 plan. **Check:** ordered by risk - assessment-submission scope, overdue/expiry job, compliance-summary fix, re-assignment de-duplication, seed script - each with the test that proves it.
