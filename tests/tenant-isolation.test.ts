import { describe, expect, it, vi } from "vitest";

import { findCourseById } from "@/repositories/courseRepository";

describe("tenant isolation", () => {
  it("includes organizationId when looking up a course by id", async () => {
    // This guards against the highest-severity data leak in a SaaS CRUD app: fetching another tenant's row by a guessed identifier.
    const findFirst = vi.fn().mockResolvedValue(null);
    const fakeDb = {
      course: {
        findFirst
      }
    };

    await findCourseById("org_acme", "course_123", fakeDb as never);

    expect(findFirst).toHaveBeenCalledWith({
      where: {
        organizationId: "org_acme",
        id: "course_123"
      }
    });
  });
});
