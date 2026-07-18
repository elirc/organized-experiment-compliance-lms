/**
 * What this file does: Validates learning path creation and course inclusion requests.
 * What calls it: Learning path API routes.
 * What it calls: Zod only.
 * What a junior engineer would likely get wrong: Accepting duplicate sort orders or unpublished course references without validating early enough.
 */
import { z } from "zod";

export const createLearningPathSchema = z.object({
  title: z.string().min(5).max(120),
  slug: z.string().min(3).max(80).regex(/^[a-z0-9-]+$/),
  description: z.string().min(20).max(1200),
  isPublished: z.boolean().default(false)
});

export const addCourseToPathSchema = z.object({
  courseId: z.string().min(1),
  sortOrder: z.number().int().min(1).max(1000)
});
