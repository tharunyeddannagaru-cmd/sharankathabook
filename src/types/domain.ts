export type UserRole = "admin" | "worker";

export type AssignmentStatus =
  | "QUEUED"
  | "ASSIGNED"
  | "ACCEPTED"
  | "IN PROGRESS"
  | "COMPLETION SUBMITTED"
  | "VERIFIED"
  | "REJECTED"
  | "CANCELLED";

export type QueueState = "QUEUED" | "ACTIVE" | "COMPLETED" | "CANCELLED";

export type NotificationType =
  | "NEW_ASSIGNMENT"
  | "NEXT_ASSIGNMENT"
  | "QUEUE_EMPTY"
  | "COMPLETION_SUBMITTED"
  | "SUBMISSION_REJECTED";

export type DeliveryStatus =
  | "PENDING"
  | "SENT"
  | "DELIVERED"
  | "READ"
  | "FAILED";

export interface AdditionalThreadColour {
  name: string;
  hex: string;
  notes?: string;
}
