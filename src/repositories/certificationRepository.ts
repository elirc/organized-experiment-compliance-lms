/**
 * What this file does: Writes learner certifications created after successful course completion.
 * What calls it: src/services/enrollmentService.ts.
 * What it calls: Prisma certification queries.
 * What a junior engineer would likely get wrong: Creating certificates without tying them back to the specific enrollment that justified them.
 */
import { prisma } from "@/lib/db/prisma";
import type { DbClient } from "@/types/database";

type CreateCertificationInput = {
  organizationId: string;
  userId: string;
  courseId: string;
  enrollmentId: string;
  issuedAt: Date;
  expiresAt: Date | null;
};

export async function createCertification(input: CreateCertificationInput, db: DbClient = prisma) {
  return db.certification.create({
    data: input
  });
}

// ⚠️ SENIOR NOTE: Certification issuance is a compliance artifact; if it is not traceable back to an enrollment, audits become painful fast.
