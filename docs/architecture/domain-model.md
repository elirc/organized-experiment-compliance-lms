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
