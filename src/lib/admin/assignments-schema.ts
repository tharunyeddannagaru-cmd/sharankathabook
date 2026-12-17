import { z } from "zod";

export const assignmentQueueEntrySchema = z.object({
  assignmentCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Assignment ID is required (e.g. PL-001).")
    .max(30),
  designId: z.string().uuid("Select a valid saree design."),
  combinationId: z.string().uuid("Select a valid colour combination."),
  weavingInstructions: z
    .string()
    .trim()
    .min(3, "Weaving instructions are required.")
    .max(2000),
});

export const createAssignmentsBatchSchema = z.object({
  workerId: z.string().uuid("Select a valid worker."),
  entries: z
    .array(assignmentQueueEntrySchema)
    .min(1, "Add at least one assignment to the queue.")
    .max(20, "Add up to 20 assignments at a time."),
});

export const editPendingAssignmentSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
  designId: z.string().uuid("Select a valid saree design."),
  combinationId: z.string().uuid("Select a valid colour combination."),
  weavingInstructions: z
    .string()
    .trim()
    .min(3, "Weaving instructions are required.")
    .max(2000),
});

export const cancelPendingAssignmentSchema = z.object({
  assignmentId: z.string().uuid("Invalid assignment ID."),
  workerId: z.string().uuid("Invalid worker ID."),
});

export const moveQueueItemSchema = z.object({
  workerId: z.string().uuid("Invalid worker ID."),
  assignmentId: z.string().uuid("Invalid assignment ID."),
  direction: z.enum(["up", "down"]),
});

export const toggleWorkerQueuePauseSchema = z.object({
  workerId: z.string().uuid("Invalid worker ID."),
  isQueuePaused: z.boolean(),
});
