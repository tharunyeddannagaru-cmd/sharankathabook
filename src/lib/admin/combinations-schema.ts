import { z } from "zod";

const hexRegex = /^#[0-9A-Fa-f]{6}$/;

export const additionalThreadSchema = z.object({
  name: z.string().trim().min(1, "Thread colour name is required.").max(50),
  hex: z
    .string()
    .trim()
    .regex(hexRegex, "HEX code must be 6 characters (e.g. #C69749).")
    .transform((v) => v.toUpperCase()),
  notes: z.string().trim().max(120).optional(),
});

export const combinationBaseSchema = z.object({
  combinationCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Combination ID/Code is required (e.g. COMB-001).")
    .max(30),
  name: z
    .string()
    .trim()
    .min(2, "Saree design/combination name is required.")
    .max(100),
  bodyColourName: z.string().trim().min(1, "Body colour name is required.").max(60),
  bodyColourHex: z
    .string()
    .trim()
    .regex(hexRegex, "Body HEX must look like #6B0F1A.")
    .transform((v) => v.toUpperCase()),
  borderColourName: z
    .string()
    .trim()
    .min(1, "Border colour name is required.")
    .max(60),
  borderColourHex: z
    .string()
    .trim()
    .regex(hexRegex, "Border HEX must look like #C69749.")
    .transform((v) => v.toUpperCase()),
  palluColourName: z
    .string()
    .trim()
    .min(1, "Pallu colour name is required.")
    .max(60),
  palluColourHex: z
    .string()
    .trim()
    .regex(hexRegex, "Pallu HEX must look like #4A0810.")
    .transform((v) => v.toUpperCase()),
  additionalThreads: z.array(additionalThreadSchema).default([]),
  weavingInstructions: z
    .string()
    .trim()
    .min(3, "Weaving instructions are required.")
    .max(2000),
  productionNotes: z.string().trim().max(1000).optional(),
});

export const updateCombinationSchema = combinationBaseSchema.extend({
  id: z.string().uuid("Invalid combination ID."),
});
