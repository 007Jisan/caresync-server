import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).optional(),
  bio: z.string().trim().max(1000).optional(),
  medicalHistory: z.string().trim().max(2000).optional(),
  avatarUrl: z
    .string()
    .trim()
    .url("Avatar must be a valid URL.")
    .or(z.literal(""))
    .optional(),
});
