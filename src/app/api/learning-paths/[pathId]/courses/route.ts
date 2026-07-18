/**
 * What this file does: Adds a published course to a learning path in a specific sort position.
 * What calls it: Path composition UI.
 * What it calls: Route helpers, addCourseToPathSchema, and learningPathService.
 * What a junior engineer would likely get wrong: Letting clients write arbitrary join rows without validating cross-entity ownership first.
 */
import { created } from "@/lib/api/response";
import { parseJson, requireSession, runRoute } from "@/lib/api/route";
import { addCourseToPathSchema } from "@/lib/validation/learningPathSchemas";
import * as learningPathService from "@/services/learningPathService";

export async function POST(
  request: Request,
  context: { params: Promise<{ pathId: string }> }
) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const input = await parseJson(request, addCourseToPathSchema);
    const { pathId } = await context.params;
    const join = await learningPathService.addCourseToLearningPath(actor, pathId, input);
    return created(join);
  });
}

// ⚠️ SENIOR NOTE: Join-table endpoints deserve the same rigor as top-level entities because they often create the hardest-to-see bugs.
