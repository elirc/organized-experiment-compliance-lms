/**
 * What this file does: Returns manager-visible compliance summaries for direct reports.
 * What calls it: src/hooks/useTeamCompliance.ts and manager dashboard UI.
 * What it calls: Route auth helpers and complianceService.
 * What a junior engineer would likely get wrong: Returning org-wide data to any manager instead of narrowing to their team membership.
 */
import { ok } from "@/lib/api/response";
import { requireSession, runRoute } from "@/lib/api/route";
import * as complianceService from "@/services/complianceService";

export async function GET(request: Request) {
  return runRoute(async () => {
    const actor = await requireSession(request);
    const summary = await complianceService.getTeamCompliance(actor);
    return ok(summary);
  });
}

// ⚠️ SENIOR NOTE: Team reporting is often the first place role checks look correct while the actual data scope is still too broad.
