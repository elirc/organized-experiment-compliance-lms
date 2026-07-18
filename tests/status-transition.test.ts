import { describe, expect, it } from "vitest";

import { transitionEnrollmentStatus } from "@/services/enrollmentService";

describe("status transition rules", () => {
  it("rejects moving an expired enrollment directly to completed", () => {
    // This protects against invalid state resurrection, which would let expired certifications look compliant again without reassignment.
    expect(() => transitionEnrollmentStatus("EXPIRED", true)).toThrow(
      "Expired enrollments cannot transition directly to completed."
    );
  });
});
