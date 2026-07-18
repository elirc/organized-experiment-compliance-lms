import { describe, expect, it } from "vitest";

import { createAssignmentSchema } from "@/lib/validation/assignmentSchemas";

describe("validation boundary", () => {
  it("rejects assignments with a past due date", () => {
    // This catches a common bug where overdue work is created immediately because the server trusted a bad client timestamp.
    const result = createAssignmentSchema.safeParse({
      title: "Forklift annual recertification",
      itemType: "COURSE",
      courseId: "course_1",
      learningPathId: null,
      assigneeUserIds: ["user_1"],
      isMandatory: true,
      dueDate: "2024-01-01T00:00:00.000Z"
    });

    expect(result.success).toBe(false);
  });
});
