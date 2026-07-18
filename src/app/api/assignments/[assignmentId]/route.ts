/**
 * What this file does: Cancels an active assignment.
 * What calls it: Manager operations UI.
 * What it calls: Route auth helpers and assignmentService.cancelAssignment().
 * What a junior engineer would likely get wrong: Shipping a generic PATCH endpoint that hides which status transitions are really allowed.
 */
import { ok } from "@/lib/api/response";
import { requireSession, runRoute } from "@/lib/api/route";
import * as assignmentService from "@/services/assignmentService";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ assignmentId: string }> }
) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const { assignmentId } = await context.params;
    const assignment = await assignmentService.cancelAssignment(actor, assignmentId);
    return ok(assignment);
  });
}

// ⚠️ SENIOR NOTE: Dedicated transition endpoints make review easier because allowed state changes are visible from the route name alone.
