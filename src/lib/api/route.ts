/**
 * What this file does: Provides thin route utilities for auth, validation, and error handling without hiding business logic.
 * What calls it: Route handlers in src/app/api/*.
 * What it calls: Session helpers, Zod schemas, and response helpers.
 * What a junior engineer would likely get wrong: Packing too much logic into a generic wrapper until route behavior becomes magical and hard to review.
 */
import type { ZodType } from "zod";

import { UnauthorizedError, ValidationError } from "@/lib/api/errors";
import { fromError } from "@/lib/api/response";
import { getSessionFromRequest } from "@/lib/auth/session";
import type { ActorSession } from "@/types/auth";

export async function parseJson<T>(request: Request, schema: ZodType<T>) {
  const body = await request.json();
  const result = schema.safeParse(body);

  if (!result.success) {
    throw new ValidationError("Request body failed validation.", result.error.flatten());
  }

  return result.data;
}

export async function requireSession(request: Request): Promise<ActorSession> {
  const session = await getSessionFromRequest(request);

  if (!session) {
    throw new UnauthorizedError();
  }

  return session;
}

export async function runRoute<T>(handler: () => Promise<Response | T>) {
  try {
    const result = await handler();
    return result instanceof Response ? result : Response.json({ data: result });
  } catch (error) {
    return fromError(error);
  }
}

// ⚠️ SENIOR NOTE: Keep route helpers narrow; once they start owning permission and domain decisions, reviews stop showing where sensitive rules truly live.
