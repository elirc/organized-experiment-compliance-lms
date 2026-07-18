/**
 * What this file does: Creates bulk assignments that fan out into learner enrollments.
 * What calls it: Manager tooling and compliance operations UI.
 * What it calls: Route helpers, assignment validation, and assignmentService.
 * What a junior engineer would likely get wrong: Assuming assignment creation is a single-row insert instead of a multi-entity workflow.
 */
import { created } from "@/lib/api/response";
import { parseJson, requireSession, runRoute } from "@/lib/api/route";
import { createAssignmentSchema } from "@/lib/validation/assignmentSchemas";
import * as assignmentService from "@/services/assignmentService";

export async function POST(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const input = await parseJson(request, createAssignmentSchema);
    const assignment = await assignmentService.createAssignment(actor, input);
    return created(assignment);
  });
}

// ⚠️ SENIOR NOTE: Bulk workflows deserve dedicated endpoints because they need their own transaction, audit, and validation boundaries.
