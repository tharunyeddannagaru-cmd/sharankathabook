import { z } from "zod";

export const createWorkerSchema = z.object({
  workerCode: z
    .string()
    .trim()
    .regex(/^W-\d{2}$/, "Worker code must look like W-01 through W-11."),
  loomNumber: z
    .string()
    .trim()
    .min(3, "Enter assigned loom number (e.g. Loom 01).")
    .max(30),
  fullName: z
    .string()
    .trim()
    .min(2, "Worker name must be at least 2 characters.")
    .max(80),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9._-]{3,32}$/,
      "Username must be 3–32 lowercase letters, numbers, dots, underscores, or hyphens."
    ),
  email: z
    .string()
    .trim()
    .email("Enter a valid email address for Supabase Auth.")
    .optional()
    .or(z.literal("")),
  phoneE164: z
    .string()
    .trim()
    .regex(
      /^\+[1-9]\d{7,14}$/,
      "Phone must be in E.164 format (e.g. +919876543210)."
    ),
  whatsappOptIn: z.boolean().default(true),
  password: z
    .string()
    .min(8, "Initial password must be at least 8 characters.")
    .max(72),
});

export const updateWorkerSchema = z.object({
  workerId: z.string().uuid("Invalid worker ID."),
  fullName: z
    .string()
    .trim()
    .min(2, "Worker name must be at least 2 characters.")
    .max(80),
  loomNumber: z.string().trim().min(3).max(30),
  phoneE164: z
    .string()
    .trim()
    .regex(
      /^\+[1-9]\d{7,14}$/,
      "Phone must be in E.164 format (e.g. +919876543210)."
    ),
  whatsappOptIn: z.boolean(),
});

export const toggleWorkerStatusSchema = z.object({
  workerId: z.string().uuid("Invalid worker ID."),
  isActive: z.boolean(),
});

export const resetWorkerPasswordSchema = z.object({
  workerId: z.string().uuid("Invalid worker ID."),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters.")
    .max(72),
});
