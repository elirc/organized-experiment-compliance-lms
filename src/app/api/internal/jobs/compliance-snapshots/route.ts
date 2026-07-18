/**
 * What this file does: Triggers the compliance snapshot background workflow for this demo app.
 * What calls it: Internal operations tooling or manual testing.
 * What it calls: Route auth helpers and complianceService.runComplianceSnapshotJob().
 * What a junior engineer would likely get wrong: Exposing internal job triggers without a platform-only permission boundary.
 */
import { ok } from "@/lib/api/response";
import { requireSession, runRoute } from "@/lib/api/route";
import * as complianceService from "@/services/complianceService";

export async function POST(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const result = await complianceService.runComplianceSnapshotJob(actor);
    return ok(result);
  });
}

// ⚠️ SENIOR NOTE: Internal routes still need the same review discipline as public ones because they can mutate large amounts of production data.
