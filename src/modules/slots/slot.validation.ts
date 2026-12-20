import { z } from "zod";
import { CONSULTATION_MODES } from "../../types/enums.js";

const timeRegex = /^\d{2}:\d{2}$/;
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const createSlotSchema = z.object({
  date: z.string().regex(dateRegex, "Date must use YYYY-MM-DD format."),
  startTime: z.string().regex(timeRegex, "Start time must use HH:mm format."),
  endTime: z.string().regex(timeRegex, "End time must use HH:mm format."),
  consultationFee: z.coerce.number().min(0, "Fee cannot be negative.").max(100000),
  mode: z.enum([CONSULTATION_MODES.IN_PERSON, CONSULTATION_MODES.ONLINE]),
});

export const updateSlotSchema = createSlotSchema.partial();

export const listSlotsQuerySchema = z.object({
  doctorId: z.string().optional(),
  date: z.string().regex(dateRegex).optional(),
  mode: z.enum([CONSULTATION_MODES.IN_PERSON, CONSULTATION_MODES.ONLINE]).optional(),
});
