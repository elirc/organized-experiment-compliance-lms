/**
 * What this file does: Resolves the acting user session from demo headers or cookies so auth stays explicit from the first line of each route.
 * What calls it: src/lib/api/route.ts, UI pages that show the active actor, and tests.
 * What it calls: demoSessions.
 * What a junior engineer would likely get wrong: Fetching session state ad hoc inside services, which couples business logic to transport details.
 */
import { cookies, headers } from "next/headers";

import { demoSessions } from "@/lib/auth/demoSessions";
import type { ActorSession, UserRole } from "@/types/auth";

function sessionFromToken(token: string | null): ActorSession | null {
  if (!token) {
    return null;
  }

  return demoSessions[token] ?? null;
}

export async function getSessionFromRequest(request: Request): Promise<ActorSession | null> {
  const token =
    request.headers.get("x-demo-session") ??
    request.headers.get("x-user-token") ??
    request.headers.get("authorization")?.replace("Demo ", "");

  return sessionFromToken(token);
}

export async function getServerSession(): Promise<ActorSession | null> {
  const headerStore = await headers();
  const cookieStore = await cookies();
  const token = headerStore.get("x-demo-session") ?? cookieStore.get("demo_session")?.value ?? "manager";

  return sessionFromToken(token);
}

export function createActorSession(input: {
  userId: string;
  organizationId: string | null;
  role: UserRole;
  email?: string;
  name?: string;
}): ActorSession {
  return {
    email: input.email ?? `${input.userId}@example.test`,
    name: input.name ?? input.userId,
    ...input
  };
}

// ⚠️ SENIOR NOTE: The placeholder adapter is isolated here so replacing demo auth with SSO later does not force service-layer rewrites.
