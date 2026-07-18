# Load-Bearing Files

## `src/lib/auth/session.ts`
- What it does: Resolves the acting identity for routes and pages.
- What calls it: `src/lib/api/route.ts`, `src/app/page.tsx`, `src/app/dashboard/manager/page.tsx`, `src/app/dashboard/learner/page.tsx`.
- What it calls: `src/lib/auth/demoSessions.ts`.
- What would break or become insecure if this file were wrong: Every protected endpoint could accept the wrong actor or no tenant context.
- What a junior engineer would likely miswrite here: Parsing headers inside services instead of keeping session logic at the boundary.

## `src/lib/permissions/requirePermission.ts`
- What it does: Converts role policy into an actual runtime authorization gate.
- What calls it: `src/services/courseService.ts`, `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, `src/services/complianceService.ts`, `src/services/learningPathService.ts`.
- What it calls: `src/lib/permissions/policies.ts`.
- What would break or become insecure if this file were wrong: Forbidden writes and cross-tenant actions could succeed silently.
- What a junior engineer would likely miswrite here: Checking only role and forgetting that non-platform actors must carry an `organizationId`.

## `src/repositories/courseRepository.ts`
- What it does: Encapsulates tenant-safe course reads and writes.
- What calls it: `src/services/courseService.ts`, `src/services/learningPathService.ts`, `src/services/assignmentService.ts`.
- What it calls: `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Course reads or publishes could leak or mutate another tenant's data.
- What a junior engineer would likely miswrite here: `findCourseById(id)` without `organizationId`.

## `src/services/courseService.ts`
- What it does: Owns course listing visibility, slug conflict rules, and publish readiness.
- What calls it: `src/app/api/courses/route.ts`, `src/app/api/courses/[courseId]/publish/route.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/services/serviceHelpers.ts`, `src/repositories/courseRepository.ts`, `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Learners could see drafts, authors could publish incomplete courses, or audit trails could go missing.
- What a junior engineer would likely miswrite here: Treating "published-only for learners" as a front-end filter.

## `src/services/assignmentService.ts`
- What it does: Turns manager assignment intent into assignment rows plus many enrollment rows.
- What calls it: `src/app/api/assignments/route.ts`, `src/app/api/assignments/[assignmentId]/route.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/repositories/userRepository.ts`, `src/repositories/learningPathRepository.ts`, `src/repositories/courseRepository.ts`, `src/repositories/assignmentRepository.ts`, `src/repositories/enrollmentRepository.ts`, `src/repositories/auditLogRepository.ts`, `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Bulk assignment could create partial data, assign unpublished content, or target users outside the tenant.
- What a junior engineer would likely miswrite here: Skipping the transaction and trusting the client's course list.

## `src/repositories/enrollmentRepository.ts`
- What it does: Stores progress rows and manager-readable learner progress.
- What calls it: `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, `src/services/complianceService.ts`.
- What it calls: `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Compliance reporting, due-date enforcement, and certificate issuance would operate on the wrong rows.
- What a junior engineer would likely miswrite here: Forgetting tenant filters on reporting queries because the query "looks internal."

## `src/services/enrollmentService.ts`
- What it does: Applies assessment outcomes to completion and certificate state.
- What calls it: `src/app/api/enrollments/[enrollmentId]/attempt/route.ts`, `tests/status-transition.test.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/repositories/enrollmentRepository.ts`, `src/repositories/certificationRepository.ts`, `src/repositories/auditLogRepository.ts`, `src/lib/db/prisma.ts`.
- What would break or become insecure if this file were wrong: Learners could complete expired enrollments or receive certificates without passing.
- What a junior engineer would likely miswrite here: Accepting a client-sent status rather than deriving the next state server-side.

## `src/services/complianceService.ts`
- What it does: Builds manager summaries and snapshot jobs from enrollment data.
- What calls it: `src/app/api/team/compliance/route.ts`, `src/app/api/internal/jobs/compliance-snapshots/route.ts`.
- What it calls: `src/lib/permissions/requirePermission.ts`, `src/repositories/userRepository.ts`, `src/repositories/enrollmentRepository.ts`, `src/repositories/complianceRepository.ts`, `src/repositories/auditLogRepository.ts`.
- What would break or become insecure if this file were wrong: Manager dashboards could quietly overexpose org data or undercount risk.
- What a junior engineer would likely miswrite here: Building summaries from all org enrollments before narrowing to the manager's direct reports.

## `src/lib/validation/assignmentSchemas.ts`
- What it does: Defines the request boundary for the highest-risk manager write flow.
- What calls it: `src/app/api/assignments/route.ts`, `tests/validation-boundary.test.ts`.
- What it calls: Zod.
- What would break or become insecure if this file were wrong: Invalid assignments could enter the system and create immediate overdue compliance states or malformed target references.
- What a junior engineer would likely miswrite here: Validating `courseId` and `learningPathId` independently instead of conditioning them on `itemType`.

## `src/app/api/courses/route.ts`
- What it does: Shows the intended route shape for this codebase: auth, validation, service.
- What calls it: Browser clients through `/api/courses`, `tests/auth-permissions.test.ts`.
- What it calls: `src/lib/api/route.ts`, `src/lib/validation/courseSchemas.ts`, `src/services/courseService.ts`.
- What would break or become insecure if this file were wrong: Even good services become awkward to use and test if request entry points are inconsistent.
- What a junior engineer would likely miswrite here: Catching errors manually in each route instead of using the shared response normalization boundary.
