/**
 * What this file does: Validates learner assessment submissions before they affect completion state or certification issuance.
 * What calls it: src/app/api/enrollments/[enrollmentId]/attempt/route.ts.
 * What it calls: Zod only.
 * What a junior engineer would likely get wrong: Trusting client-calculated pass/fail results instead of validating the raw score on the server.
 */
import { z } from "zod";

export const submitAssessmentSchema = z.object({
  score: z.number().int().min(0).max(100)
});
