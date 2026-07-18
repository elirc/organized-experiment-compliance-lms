/**
 * What this file does: Accepts learner assessment scores and delegates completion logic to the enrollment service.
 * What calls it: Learner-facing UI and tests.
 * What it calls: Route helpers, submitAssessmentSchema, and enrollmentService.
 * What a junior engineer would likely get wrong: Letting the client send a status field and trusting it instead of deriving status on the server.
 */
import { ok } from "@/lib/api/response";
import { parseJson, requireSession, runRoute } from "@/lib/api/route";
import { submitAssessmentSchema } from "@/lib/validation/enrollmentSchemas";
import * as enrollmentService from "@/services/enrollmentService";

export async function POST(
  request: Request,
  context: { params: Promise<{ enrollmentId: string }> }
) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const input = await parseJson(request, submitAssessmentSchema);
    const { enrollmentId } = await context.params;
    const enrollment = await enrollmentService.submitAssessment(actor, enrollmentId, input.score);
    return ok(enrollment);
  });
}

// ⚠️ SENIOR NOTE: Assessment submission routes are state transitions, not plain updates, so the payload should stay intentionally narrow.
