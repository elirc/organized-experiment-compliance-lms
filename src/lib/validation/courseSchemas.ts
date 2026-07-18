/**
 * What this file does: Validates course create and publish inputs at the API boundary.
 * What calls it: src/app/api/courses/route.ts and src/app/api/courses/[courseId]/publish/route.ts.
 * What it calls: Zod only.
 * What a junior engineer would likely get wrong: Treating form validation as enough and letting unsafe payloads reach the service layer.
 */
import { z } from "zod";

export const createCourseSchema = z.object({
  title: z.string().min(5).max(120),
  slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().min(20).max(1200),
  category: z.string().min(2).max(80),
  estimatedMinutes: z.number().int().min(5).max(1440),
  assessmentQuestionCount: z.number().int().min(0).max(100),
  passingScore: z.number().int().min(50).max(100),
  recertificationMonths: z.number().int().min(1).max(36).nullable(),
  awardsCertificate: z.boolean()
});

export const publishCourseSchema = z.object({
  courseId: z.string().min(1)
});
