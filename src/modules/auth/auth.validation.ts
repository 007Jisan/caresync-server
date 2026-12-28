import { z } from "zod";
import { PASSWORD_REGEX, PASSWORD_RULE_MESSAGE } from "../../utils/password.js";
import { USER_ROLES } from "../../types/enums.js";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(100),
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z.string().regex(PASSWORD_REGEX, PASSWORD_RULE_MESSAGE),
  role: z
    .enum([USER_ROLES.USER, USER_ROLES.OPERATOR])
    .default(USER_ROLES.USER),
  avatarUrl: z
    .string()
    .trim()
    .url("Profile image must be a valid URL.")
    .or(z.literal(""))
    .optional(),
  phone: z.string().trim().max(30).optional(),
  // Optional onboarding fields if registering as Doctor/Operator
  specialization: z.string().trim().max(120).optional(),
  departmentName: z.string().trim().max(100).optional(),
  clinicAffiliation: z.string().trim().max(160).optional(),
  registrationNumber: z.string().trim().max(80).optional(),
  locationCity: z.string().trim().max(80).optional(),
  baseConsultationFee: z.coerce.number().min(0).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address.").toLowerCase(),
  password: z.string().min(1, "Password is required."),
});

export const googleLoginSchema = z
  .object({
    credential: z.string().min(1).optional(),
    accessToken: z.string().min(1).optional(),
    role: z.enum([USER_ROLES.USER, USER_ROLES.OPERATOR]).optional(),
  })
  .refine((data) => Boolean(data.credential || data.accessToken), {
    message: "Google credential or accessToken is required.",
  });
