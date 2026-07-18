/**
 * What this file does: Lists and creates learning paths for the actor's organization.
 * What calls it: Path management UI and manager assignment preparation.
 * What it calls: Route helpers, validation, and learningPathService.
 * What a junior engineer would likely get wrong: Treating learning paths as simple labels and ignoring their tenant-safe composition rules.
 */
import { created, ok } from "@/lib/api/response";
import { parseJson, requireSession, runRoute } from "@/lib/api/route";
import { createLearningPathSchema } from "@/lib/validation/learningPathSchemas";
import * as learningPathService from "@/services/learningPathService";

export async function GET(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const paths = await learningPathService.listLearningPaths(actor);
    return ok(paths);
  });
}

export async function POST(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const input = await parseJson(request, createLearningPathSchema);
    const path = await learningPathService.createLearningPath(actor, input);
    return created(path);
  });
}

// ⚠️ SENIOR NOTE: Learning paths look CRUD-simple, but their downstream effects on bulk assignment make their validation more important than the UI suggests.
