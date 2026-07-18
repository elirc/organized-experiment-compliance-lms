/**
 * What this file does: Validates assignment payloads, including bulk assignment inputs and due-date rules.
 * What calls it: src/app/api/assignments/route.ts.
 * What it calls: Zod only.
 * What a junior engineer would likely get wrong: Letting past due dates through and assuming downstream business logic will clean it up.
 */
import { z } from "zod";

export const createAssignmentSchema = z
  .object({
    title: z.string().min(5).max(120),
    itemType: z.enum(["COURSE", "LEARNING_PATH"]),
    courseId: z.string().min(1).nullable(),
    learningPathId: z.string().min(1).nullable(),
    assigneeUserIds: z.array(z.string().min(1)).min(1).max(100),
    isMandatory: z.boolean(),
    dueDate: z.string().datetime().nullable()
  })
  .superRefine((input, ctx) => {
    if (input.itemType === "COURSE" && !input.courseId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "courseId is required when assigning a course.",
        path: ["courseId"]
      });
    }

    if (input.itemType === "LEARNING_PATH" && !input.learningPathId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "learningPathId is required when assigning a learning path.",
        path: ["learningPathId"]
      });
    }

    if (input.dueDate && new Date(input.dueDate).getTime() <= Date.now()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Assignments must have a due date in the future.",
        path: ["dueDate"]
      });
    }
  });

export const cancelAssignmentSchema = z.object({
  assignmentId: z.string().min(1)
});
