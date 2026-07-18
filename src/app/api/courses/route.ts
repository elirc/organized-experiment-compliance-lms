/**
 * What this file does: Lists tenant-visible courses and allows authorized roles to create new courses.
 * What calls it: src/hooks/useCourses.ts and authoring flows.
 * What it calls: Route auth helpers, course validation, and courseService.
 * What a junior engineer would likely get wrong: Putting creation rules in the form only and leaving POST unprotected.
 */
import { created, ok } from "@/lib/api/response";
import { parseJson, requireSession, runRoute } from "@/lib/api/route";
import { createCourseSchema } from "@/lib/validation/courseSchemas";
import * as courseService from "@/services/courseService";

export async function GET(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const courses = await courseService.listCourses(actor);
    return ok(courses);
  });
}

export async function POST(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const input = await parseJson(request, createCourseSchema);
    const course = await courseService.createCourse(actor, input);
    return created(course);
  });
}

// ⚠️ SENIOR NOTE: The route should stay boring; if business rules creep in here, tests become transport-heavy and harder to trust.
