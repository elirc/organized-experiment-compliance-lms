# Domain Model

```mermaid
erDiagram
  Organization ||--o{ User : has
  Organization ||--o{ Course : owns
  Organization ||--o{ LearningPath : owns
  Organization ||--o{ Assignment : owns
  Organization ||--o{ Enrollment : owns
  Organization ||--o{ Certification : owns
  Organization ||--o{ ComplianceSnapshot : owns
  User ||--o{ User : manages
  User ||--o{ Course : authors
  User ||--o{ Assignment : creates
  User ||--o{ Enrollment : takes
  User ||--o{ Certification : receives
  Course ||--o{ LearningPathCourse : included_in
  LearningPath ||--o{ LearningPathCourse : includes
  Assignment ||--o{ Enrollment : expands_into
  Course ||--o{ Enrollment : assigned_for
  Enrollment ||--o{ Certification : issues
```

Entities:

- `Organization`
  Schema: `prisma/schema.prisma` model `Organization`
  Primary service owner: tenant boundary is enforced across services through `src/services/serviceHelpers.ts` and repository `organizationId` filters.

- `User`
  Schema: `prisma/schema.prisma` model `User`
  Primary service owner: `src/services/complianceService.ts` uses manager relationships, and `src/services/assignmentService.ts` validates assignees through `src/repositories/userRepository.ts`.

- `Course`
  Schema: `prisma/schema.prisma` model `Course`
  Primary service owner: `src/services/courseService.ts`

- `LearningPath`
  Schema: `prisma/schema.prisma` model `LearningPath`
  Primary service owner: `src/services/learningPathService.ts`

- `LearningPathCourse`
  Schema: `prisma/schema.prisma` model `LearningPathCourse`
  Primary service owner: `src/services/learningPathService.ts`

- `Assignment`
  Schema: `prisma/schema.prisma` model `Assignment`
  Primary service owner: `src/services/assignmentService.ts`

- `Enrollment`
  Schema: `prisma/schema.prisma` model `Enrollment`
  Primary service owner: `src/services/assignmentService.ts` creates assigned enrollments and `src/services/enrollmentService.ts` transitions them.

- `Certification`
  Schema: `prisma/schema.prisma` model `Certification`
  Primary service owner: `src/services/enrollmentService.ts`

- `ComplianceSnapshot`
  Schema: `prisma/schema.prisma` model `ComplianceSnapshot`
  Primary service owner: `src/services/complianceService.ts`

- `AuditLog`
  Schema: `prisma/schema.prisma` model `AuditLog`
  Primary service owner: written from `src/services/courseService.ts`, `src/services/assignmentService.ts`, `src/services/enrollmentService.ts`, `src/services/learningPathService.ts`, and `src/services/complianceService.ts`

Why this model matters:

- `Assignment` is intentionally separate from `Enrollment`. The assignment is the management intent; the enrollment rows are the learner-level execution records. You can see that split in `src/services/assignmentService.ts` where `createAssignment()` writes one assignment row and then upserts many enrollments in a transaction.
- `Certification` is intentionally separate from `Enrollment`. Completion status and compliance artifacts are related but not identical. `src/services/enrollmentService.ts` issues a certification only after a passing assessment and stores the artifact in `src/repositories/certificationRepository.ts`.
- `ComplianceSnapshot` is a derived reporting entity, not a source-of-truth entity. `src/services/complianceService.ts` computes it from live enrollment data and stores it via `src/repositories/complianceRepository.ts`.

## Relations the diagram leaves out

```mermaid
erDiagram
  Course ||--o{ Assignment : "courseId (optional)"
  LearningPath ||--o{ Assignment : "learningPathId (optional)"
  Course ||--o{ Certification : "courseId"
  User ||--o{ AuditLog : "actorUserId (optional)"
```

From `prisma/schema.prisma:162-163` (assignment targets), `:206` (certification course), and `:236` (audit actor). Note what is *not* a relation: `ComplianceSnapshot.managerUserId` (`:216`) is a plain string with no foreign key to `User`.

## Line map and tenant keys

| Model | Lines | Tenant column | Uniques beyond `id` |
| --- | --- | --- | --- |
| `Organization` | `schema.prisma:52-67` | - | `slug` |
| `User` | `:69-90` | `organizationId String?` (nullable) | `email` (global) |
| `Course` | `:92-116` | `organizationId` | `[organizationId, slug]` |
| `LearningPath` | `:118-133` | `organizationId` | `[organizationId, slug]` |
| `LearningPathCourse` | `:135-145` | **none** | `[learningPathId, courseId]`, `[learningPathId, sortOrder]` |
| `Assignment` | `:147-167` | `organizationId` | - |
| `Enrollment` | `:169-194` | `organizationId` | `[userId, courseId, assignmentId]` |
| `Certification` | `:196-211` | `organizationId` | - |
| `ComplianceSnapshot` | `:213-224` | `organizationId` | - |
| `AuditLog` | `:226-239` | `organizationId String?` | - |

Three details here matter in practice:

1. **`User.email` is globally unique** (`:72`), not per organization. Two tenants cannot each have an `admin@example.com`. Multi-tenant schemas often use a composite key such as `@@unique([organizationId, email])` instead; which is right depends on whether one person may belong to several organizations.
2. **`LearningPathCourse` has no `organizationId`.** The repository says so (`src/repositories/learningPathRepository.ts:75`), and the service compensates by loading both the path and the course with tenant-scoped reads before inserting (`src/services/learningPathService.ts:61-64`).
3. **`Enrollment`'s unique key includes a nullable column.** `assignmentId String?` (`:174`) is part of `@@unique([userId, courseId, assignmentId])` (`:191`). In PostgreSQL, unique constraints treat `NULL`s as distinct, so the key does not prevent duplicate *self-serve* enrollments (where `assignmentId` is null) for the same user and course. No code creates self-serve enrollments today (`SELF_SERVE` appears only in `src/types/domain.ts:10`), so this is latent.

## Enrollment status: five values, two of which nothing sets

`enum EnrollmentStatus` (`schema.prisma:44-50`) has `NOT_STARTED`, `IN_PROGRESS`, `COMPLETED`, `OVERDUE`, `EXPIRED`. Who writes each, by grep across `src/`:

| Status | Written by |
| --- | --- |
| `NOT_STARTED` | schema default (`:176`); `upsertAssignmentEnrollment()` update branch (`src/repositories/enrollmentRepository.ts:30-33`) |
| `IN_PROGRESS` | `submitAssessment()` on a failed score (`src/services/enrollmentService.ts:25`, `:56`) |
| `COMPLETED` | `submitAssessment()` on a passing score |
| `OVERDUE` | only `expirePastDueEnrollments()` (`enrollmentRepository.ts:102-114`) - **which nothing calls** |
| `EXPIRED` | **nothing** |

So in a running system, no enrollment ever becomes `OVERDUE` or `EXPIRED`. Consequences:

- The manager dashboard's `overdueCount` (`src/services/complianceService.ts:23-24`) is always 0 for real data, even for enrollments far past their `dueDate`.
- The only guard in the transition function - "expired cannot complete" - protects a state that cannot occur.
- The test for it (`tests/status-transition.test.ts`) is correct but tests a currently unreachable path.

## The enrollment transition, executed

`src/services/enrollmentService.ts:17-26`:

```ts
export function transitionEnrollmentStatus(
  currentStatus: EnrollmentStatus,
  passedAssessment: boolean
): "IN_PROGRESS" | "COMPLETED" {
  if (currentStatus === "EXPIRED") {
    throw new ConflictError("Expired enrollments cannot transition directly to completed.");
  }

  return passedAssessment ? "COMPLETED" : "IN_PROGRESS";
}
```

Sliced from the file and run:

| From | Passed? | Result |
| --- | --- | --- |
| `EXPIRED` | true | throws `Expired enrollments cannot transition directly to completed.` |
| `EXPIRED` | false | **also throws** - with the same "to completed" message, although the target would be `IN_PROGRESS` |
| `COMPLETED` | false | **`IN_PROGRESS`** |
| `COMPLETED` | true | `COMPLETED` |
| `OVERDUE` | true | `COMPLETED` |
| `NOT_STARTED` | false | `IN_PROGRESS` |

### Finding - a failed retake erases a completion

When a completed learner submits again and fails, `submitAssessment()` writes (`enrollmentService.ts:53-64`): `status: "IN_PROGRESS"`, `completedAt: null`, `expiresAt: null`, `certificateIssuedAt: null`. The `Certification` row created by the earlier pass is not touched (no code deletes or revokes certifications - grep). Result: the enrollment says "not complete, no certificate", and the certification table says "certified until X". Conversely, every *passing* resubmission creates another `Certification` row (`:66-78`), since `Certification` has no unique key (`schema.prisma:209-210` are indexes only). *Transition executed; persistence effects verified by reading.*

## Date math, executed

`addMonths()` (`src/services/serviceHelpers.ts:18-26`):

```ts
export function addMonths(date: Date, months: number | null) {
  if (!months) {
    return null;
  }

  const next = new Date(date);
  next.setMonth(next.getMonth() + months);
  return next;
}
```

- **Month-end overflow:** January 31 + 1 month returns **March 3** (2026; executed). A learner certified on the 31st gets a recertification date a few days late. `setMonth` also uses the server's local time zone.
- `recertificationMonths: 0` would mean "no expiry" (`!months` is true for 0; executed), but the schema forbids 0 at the API boundary (`src/lib/validation/courseSchemas.ts:17`: `.min(1)`), so only direct database edits can hit it.

## Course status

`CourseStatus` has `DRAFT`, `PUBLISHED`, `ARCHIVED` (`schema.prisma:23-27`). Only `DRAFT -> PUBLISHED` exists in code (`src/services/courseService.ts:75-84`). `ARCHIVED` is never written (grep), so there is no way to retire a course, and the `courseStatuses` constant in `src/types/domain.ts:1` is unused.

## Exercises (Goal + Check)

1. **Junior - Goal:** name the one tenant-owned model without `organizationId`. **Check:** `LearningPathCourse` (`schema.prisma:135-145`).
2. **Junior - Goal:** predict `transitionEnrollmentStatus("COMPLETED", false)`. **Check:** `"IN_PROGRESS"` (executed).
3. **Mid - Goal:** make `OVERDUE` real. **Check:** `expirePastDueEnrollments()` is called by the snapshot job (or a new job) for the actor's organization, and an enrollment with `dueDate` yesterday shows `overdueCount: 1` on the dashboard.
4. **Mid - Goal:** stop a failed retake from erasing a valid completion. **Check:** submitting a failing score on a `COMPLETED`, unexpired enrollment returns 409 or leaves `status`, `completedAt`, and `expiresAt` unchanged; a test pins the choice.
5. **Senior - Goal:** define the certification lifecycle. **Check:** a written rule for issue, renew, expire, and revoke; a unique key or "current certification" pointer so the certification table and the enrollment cannot disagree.
