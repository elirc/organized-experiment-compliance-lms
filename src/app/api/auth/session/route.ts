/**
 * What this file does: Exposes the resolved demo session so UI code can confirm the active actor and tenant context.
 * What calls it: Client hooks or manual debugging from the browser.
 * What it calls: src/lib/auth/session.ts and response helpers.
 * What a junior engineer would likely get wrong: Returning auth state from many routes separately instead of keeping one explicit session endpoint.
 */
import { ok } from "@/lib/api/response";
import { runRoute } from "@/lib/api/route";
import { getSessionFromRequest } from "@/lib/auth/session";

export async function GET(request: Request) {
  return runRoute(async () => {
    const session = await getSessionFromRequest(request);
    return ok(session);
  });
}

// ⚠️ SENIOR NOTE: A small session endpoint is useful for debugging auth flows, but it still needs the same adapter boundary as protected routes.
