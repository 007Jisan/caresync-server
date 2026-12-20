import { z } from "zod";
import { TICKET_STATUS } from "../../types/enums.js";

export const createTicketSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(3000),
});

export const updateTicketStatusSchema = z.object({
  status: z.enum([TICKET_STATUS.OPEN, TICKET_STATUS.IN_REVIEW, TICKET_STATUS.RESOLVED]),
});
