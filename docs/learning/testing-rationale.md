# Testing Rationale

`tests/auth-permissions.test.ts` - `rejects a learner trying to create a course with 403`

This test matters because course creation is a privileged write and the frontend alone cannot be trusted to block it. The failure mode it guards against is classic: someone hides the button for learners, but the backend route still accepts the request. A more thorough production suite would test every protected permission boundary, not just one route, and would verify both `403` and `401` paths.

`tests/validation-boundary.test.ts` - `rejects assignments with a past due date`

This behavior matters because due dates shape compliance state immediately. If the API accepts past-dated assignments, the system can create instant overdue work and confuse reporting from the first insert. A stronger production suite would test bad combinations of `itemType`, `courseId`, `learningPathId`, oversized assignee lists, and time-zone edge cases around "future" dates.

`tests/status-transition.test.ts` - `rejects moving an expired enrollment directly to completed`

This test protects a subtle workflow bug: invalid state resurrection. Without it, a learner or admin could bypass the intended recertification path and make expired training appear compliant again. A fuller suite would cover every allowed and disallowed transition, plus the coupled certificate side effects for passing and failing assessments.

`tests/tenant-isolation.test.ts` - `includes organizationId when looking up a course by id`

This is the highest-severity safety test in the repo because the biggest real SaaS failure here is cross-tenant access through a guessed identifier. The test is intentionally small and direct: it verifies the repository includes `organizationId` in the query shape. A more production-grade suite would add integration tests that seed multiple tenants and prove no cross-tenant reads or writes can succeed through API routes or service calls.
