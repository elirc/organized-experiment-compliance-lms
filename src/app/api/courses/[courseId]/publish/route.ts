/**
 * What this file does: Publishes a course after the service verifies readiness and permissions.
 * What calls it: Authoring UI mutations or manual API use.
 * What it calls: Route auth helpers and courseService.publishCourse().
 * What a junior engineer would likely get wrong: Publishing directly in the repository without central state-transition checks.
 */
import { ok } from "@/lib/api/response";
import { requireSession, runRoute } from "@/lib/api/route";
import * as courseService from "@/services/courseService";

export async function POST(
  request: Request,
  context: { params: Promise<{ courseId: string }> }
) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const { courseId } = await context.params;
    const course = await courseService.publishCourse(actor, courseId);
    return ok(course);
  });
}

// ⚠️ SENIOR NOTE: State-transition routes should be explicit and named by the transition, not hidden behind a generic update endpoint.
