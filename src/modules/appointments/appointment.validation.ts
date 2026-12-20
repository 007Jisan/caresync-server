import { z } from "zod";
import {
  APPOINTMENT_STATUS,
  ATTENDANCE_STATUS,
} from "../../types/enums.js";

export const createAppointmentSchema = z.object({
  slotId: z.string().min(1, "Please select a consultation slot."),
  symptoms: z.string().trim().max(2000).optional(),
  medicalHistory: z.string().trim().max(2000).optional(),
});

export const cancelAppointmentSchema = z.object({
  reason: z.string().trim().max(500).optional(),
});

export const updateAppointmentStatusSchema = z.object({
  status: z
    .enum([
      APPOINTMENT_STATUS.CONFIRMED,
      APPOINTMENT_STATUS.IN_PROGRESS,
      APPOINTMENT_STATUS.COMPLETED,
    ])
    .optional(),
  attendanceStatus: z
    .enum([
      ATTENDANCE_STATUS.PENDING,
      ATTENDANCE_STATUS.PRESENT,
      ATTENDANCE_STATUS.ABSENT,
    ])
    .optional(),
  meetingLink: z.string().trim().url().or(z.literal("")).optional(),
});

export const prescriptionSchema = z.object({
  diagnosis: z.string().trim().min(2, "Diagnosis is required.").max(1000),
  medicines: z
    .array(
      z.object({
        medicine: z.string().trim().min(1).max(200),
        dosage: z.string().trim().min(1).max(120),
        duration: z.string().trim().min(1).max(120),
        instructions: z.string().trim().max(300).optional(),
      })
    )
    .default([]),
  advice: z.string().trim().max(2000).default(""),
  followUpDate: z.string().trim().max(30).optional(),
  consultationNotes: z.string().trim().max(5000).optional(),
});
