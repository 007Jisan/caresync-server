import { z } from "zod";

export const createReviewSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required."),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5, "Please share a brief comment.").max(1000),
});
