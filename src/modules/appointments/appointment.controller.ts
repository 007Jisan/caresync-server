import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { streamConsultationInvoicePdf } from "../../utils/pdfInvoice.js";
import { appointmentService } from "./appointment.service.js";
import { Appointment } from "./appointment.model.js";
import { Payment } from "../payments/payment.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { User } from "../users/user.model.js";

export const createAppointment = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.createBooking(req.user!.id, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: "Appointment slot reserved. Complete payment to confirm your consultation.",
    data: appointment,
  });
});

export const listAppointments = asyncHandler(async (req: Request, res: Response) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const appointments = await appointmentService.listByRole(req.user!, status);
  return sendResponse(res, { data: appointments });
});

export const getAppointmentById = asyncHandler(async (req: Request, res: Response) => {
  const data = await appointmentService.getById(String(req.params.id), req.user!);
  return sendResponse(res, { data });
});

export const cancelAppointment = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.cancelAppointment(
    String(req.params.id),
    req.user!,
    req.body?.reason
  );
  return sendResponse(res, {
    message: "Appointment cancelled successfully.",
    data: appointment,
  });
});

export const updateAppointmentStatus = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.updateStatus(
    String(req.params.id),
    req.user!.id,
    req.body
  );
  return sendResponse(res, {
    message: "Appointment status updated successfully.",
    data: appointment,
  });
});

export const issuePrescription = asyncHandler(async (req: Request, res: Response) => {
  const appointment = await appointmentService.issuePrescription(
    String(req.params.id),
    req.user!.id,
    req.body
  );
  return sendResponse(res, {
    message: "Digital prescription & consultation notes saved.",
    data: appointment,
  });
});

export const downloadInvoice = asyncHandler(async (req: Request, res: Response) => {
  const { appointment, payment } = await appointmentService.getById(
    String(req.params.id),
    req.user!
  );

  const [doctor, patient] = await Promise.all([
    DoctorProfile.findById(
      typeof appointment.doctorId === "object" && appointment.doctorId !== null
        ? (appointment.doctorId as { _id: unknown })._id
        : appointment.doctorId
    ).lean(),
    User.findById(
      typeof appointment.patientId === "object" && appointment.patientId !== null
        ? (appointment.patientId as { _id: unknown })._id
        : appointment.patientId
    ).lean(),
  ]);

  streamConsultationInvoicePdf(res, {
    bookingReference: appointment.bookingReference,
    transactionId: payment?.transactionId || "UNPAID",
    paymentStatus: payment?.status || appointment.paymentStatus,
    paidAt: payment?.paidAt,
    patientName: patient?.name || "Patient",
    patientEmail: patient?.email || "",
    doctorName: doctor?.doctorName || appointment.doctorName,
    specialization: doctor?.specialization || appointment.departmentName,
    registrationNumber: doctor?.registrationNumber || "N/A",
    clinicAffiliation: doctor?.clinicAffiliation || appointment.clinicAffiliation,
    date: appointment.date,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    mode: appointment.mode,
    feeAmount: appointment.feeAmount,
    currency: payment?.currency || "BDT",
    appointmentStatus: appointment.status,
  });
});

// Keep references used for TypeScript strict checks if needed
void Appointment;
void Payment;
