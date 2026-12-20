import { z } from "zod";
import { CONSULTATION_MODES } from "../../types/enums.js";

export const doctorQuerySchema = z.object({
  search: z.string().trim().optional(),
  department: z.string().trim().optional(),
  location: z.string().trim().optional(),
  mode: z.enum([CONSULTATION_MODES.IN_PERSON, CONSULTATION_MODES.ONLINE]).optional(),
  minFee: z.coerce.number().min(0).optional(),
  maxFee: z.coerce.number().min(0).optional(),
  verified: z.enum(["true", "false"]).optional(),
  sort: z
    .enum(["rating_desc", "fee_asc", "fee_desc", "experience_desc", "newest"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
});

export const updateDoctorProfileSchema = z.object({
  doctorName: z.string().trim().min(2).max(120).optional(),
  departmentName: z.string().trim().min(2).max(100).optional(),
  specialization: z.string().trim().min(2).max(120).optional(),
  clinicAffiliation: z.string().trim().min(2).max(160).optional(),
  conditionsTreated: z.array(z.string().trim().min(1).max(80)).max(25).optional(),
  registrationNumber: z.string().trim().min(3).max(80).optional(),
  qualifications: z.array(z.string().trim().min(1).max(120)).max(15).optional(),
  experienceYears: z.coerce.number().int().min(0).max(70).optional(),
  locationCity: z.string().trim().min(2).max(80).optional(),
  chamberAddress: z.string().trim().max(250).optional(),
  baseConsultationFee: z.coerce.number().min(0).max(100000).optional(),
  modes: z
    .array(z.enum([CONSULTATION_MODES.IN_PERSON, CONSULTATION_MODES.ONLINE]))
    .min(1)
    .optional(),
  licenseDocumentUrl: z
    .string()
    .trim()
    .url("License document must be a valid URL.")
    .or(z.literal(""))
    .optional(),
  avatarUrl: z
    .string()
    .trim()
    .url("Avatar must be a valid URL.")
    .or(z.literal(""))
    .optional(),
  bio: z.string().trim().max(2000).optional(),
});
