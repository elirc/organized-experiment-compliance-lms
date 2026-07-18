/**
 * What this file does: Converts successful results and typed AppError failures into consistent JSON responses.
 * What calls it: API route handlers in src/app/api/*.
 * What it calls: NextResponse and AppError.
 * What a junior engineer would likely get wrong: Returning raw thrown error objects, which leaks stack details and makes clients parse inconsistent shapes.
 */
import { NextResponse } from "next/server";

import { AppError } from "@/lib/api/errors";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ data }, init);
}

export function created<T>(data: T) {
  return ok(data, { status: 201 });
}

export function fromError(error: unknown) {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          details: error.details
        }
      },
      { status: error.status }
    );
  }

  return NextResponse.json(
    {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected error occurred."
      }
    },
    { status: 500 }
  );
}

// ⚠️ SENIOR NOTE: Error normalization belongs at the route boundary so services can stay framework-agnostic and easy to test.
