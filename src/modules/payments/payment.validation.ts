import { z } from "zod";

export const initPaymentSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required."),
});
