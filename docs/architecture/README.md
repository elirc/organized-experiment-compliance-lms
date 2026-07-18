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

The architectural center of gravity is the service layer, not React. The reason is visible in `src/services/assignmentService.ts` and `src/services/enrollmentService.ts`: the hard problems here are permissions, tenant scoping, state transitions, and transaction boundaries, which need to stay server-side and reviewable.
