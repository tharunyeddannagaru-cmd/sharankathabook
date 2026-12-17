import { z } from "zod";

export const designBaseSchema = z.object({
  designCode: z
    .string()
    .trim()
    .toUpperCase()
    .min(2, "Design reference number is required (e.g. DSN-001).")
    .max(40),
  sareeName: z
    .string()
    .trim()
    .min(2, "Saree design name is required.")
    .max(120),
  defaultCombinationId: z
    .string()
    .uuid("Select a valid default colour combination.")
    .optional()
    .or(z.literal("")),
  borderDesign: z.string().trim().max(200).optional(),
  palluDesign: z.string().trim().max(200).optional(),
  threadDetails: z.string().trim().max(400).optional(),
  weavingInstructions: z
    .string()
    .trim()
    .min(3, "Weaving instructions are required.")
    .max(2000),
  productionNotes: z.string().trim().max(1000).optional(),
  isActive: z.boolean().default(true),
});

export const updateDesignSchema = designBaseSchema.extend({
  id: z.string().uuid("Invalid design ID."),
});
