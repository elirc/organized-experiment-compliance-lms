import { describe, expect, it } from "vitest";

import { POST as createCourseRoute } from "@/app/api/courses/route";

describe("auth and permission enforcement", () => {
  it("rejects a learner trying to create a course with 403", async () => {
    // This guards against a production bug where UI-only role checks exist, but the backend still accepts forbidden writes.
    const request = new Request("http://localhost/api/courses", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-demo-session": "learner"
      },
      body: JSON.stringify({
        title: "Warehouse Safety Basics",
        slug: "warehouse-safety-basics",
        description: "A safety course that is long enough to satisfy the validation boundary.",
        category: "Safety",
        estimatedMinutes: 30,
        assessmentQuestionCount: 5,
        passingScore: 80,
        recertificationMonths: 12,
        awardsCertificate: true
      })
    });

    const response = await createCourseRoute(request);
    const payload = await response.json();

    expect(response.status).toBe(403);
    expect(payload.error.code).toBe("FORBIDDEN");
  });
});
