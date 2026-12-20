import { z } from "zod";
import { USER_ROLES, VERIFICATION_STATUS } from "../../types/enums.js";

export const verifyDoctorSchema = z.object({
  verificationStatus: z
    .enum([
      VERIFICATION_STATUS.PENDING,
      VERIFICATION_STATUS.APPROVED,
      VERIFICATION_STATUS.REJECTED,
    ])
    .optional(),
  isVerified: z.boolean().optional(),
  rejectionReason: z.string().trim().max(500).optional(),
});

export const toggleSuspendSchema = z.object({
  isSuspended: z.boolean(),
});

export const updateUserRoleSchema = z.object({
  role: z.enum([USER_ROLES.USER, USER_ROLES.OPERATOR, USER_ROLES.ADMIN]),
});
