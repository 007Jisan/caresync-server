import { Appointment } from "./appointment.model.js";
import { Slot } from "../slots/slot.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { User } from "../users/user.model.js";
import { Payment } from "../payments/payment.model.js";
import { Review } from "../reviews/review.model.js";
import {
  APPOINTMENT_STATUS,
  CONSULTATION_MODES,
  PAYMENT_STATUS,
  SLOT_STATUS,
  USER_ROLES,
  VERIFICATION_STATUS,
  type AppointmentStatus,
  type AttendanceStatus,
  type UserRole,
} from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  generateBookingReference,
  generateMeetingLink,
} from "../../utils/bookingRef.js";
import { isSlotInPast } from "../../utils/timeSlot.js";
import { env } from "../../config/env.js";

export const appointmentService = {
  /**
   * Challenge 2: Slot Collision & Double-Booking Prevention.
   * Rejects any booking where the requested doctorId, date, and startTime
   * are already booked with a Confirmed (or In-Progress) status, or held by another active checkout.
   */
  async createBooking(
    patientId: string,
    payload: { slotId: string; symptoms?: string; medicalHistory?: string }
  ) {
    const slot = await Slot.findById(payload.slotId);
    if (!slot) {
      throw ApiError.notFound("Selected consultation slot was not found.");
    }
    if (slot.status === SLOT_STATUS.CANCELLED) {
      throw ApiError.conflict("This consultation slot is no longer available.");
    }
    if (isSlotInPast(slot.date, slot.startTime, env.APP_TIMEZONE)) {
      throw ApiError.badRequest("Cannot book a consultation slot in the past.");
    }

    const doctor = await DoctorProfile.findById(slot.doctorId);
    if (!doctor || doctor.verificationStatus !== VERIFICATION_STATUS.APPROVED) {
      throw ApiError.badRequest("This specialist is not currently accepting bookings.");
    }

    // Explicit collision check against Confirmed / In-Progress bookings
    const existingConfirmed = await Appointment.findOne({
      doctorId: slot.doctorId,
      date: slot.date,
      startTime: slot.startTime,
      status: {
        $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.IN_PROGRESS],
      },
    });
    if (existingConfirmed) {
      throw ApiError.conflict(
        `Slot collision detected: Dr. ${doctor.doctorName} is already confirmed on ${slot.date} at ${slot.startTime}. Please choose another slot.`
      );
    }

    const now = new Date();
    // Atomic temporary hold check so two users don't race simultaneously
    const existingHoldByOther = await Appointment.findOne({
      slotId: slot._id,
      patientId: { $ne: patientId },
      status: APPOINTMENT_STATUS.PENDING,
      createdAt: { $gt: new Date(now.getTime() - env.SLOT_HOLD_MINUTES * 60 * 1000) },
    });
    if (existingHoldByOther) {
      throw ApiError.conflict(
        "This slot is temporarily held by another patient completing payment. Please try another time or retry in a few minutes."
      );
    }

    const patient = await User.findById(patientId).select("medicalHistory");
    const bookingReference = generateBookingReference();
    const meetingLink =
      slot.mode === CONSULTATION_MODES.ONLINE
        ? generateMeetingLink(bookingReference)
        : "";

    const appointment = await Appointment.create({
      bookingReference,
      patientId,
      doctorId: doctor._id,
      doctorUserId: doctor.userId,
      slotId: slot._id,
      doctorName: doctor.doctorName,
      clinicAffiliation: doctor.clinicAffiliation,
      departmentName: doctor.departmentName,
      date: slot.date,
      startTime: slot.startTime,
      endTime: slot.endTime,
      mode: slot.mode,
      feeAmount: slot.consultationFee,
      symptoms: payload.symptoms || "",
      medicalHistorySnapshot: payload.medicalHistory || patient?.medicalHistory || "",
      status: APPOINTMENT_STATUS.PENDING,
      paymentStatus: PAYMENT_STATUS.UNPAID,
      meetingLink,
    });

    // Place short hold on the slot
    slot.status = SLOT_STATUS.HELD;
    slot.heldUntil = new Date(now.getTime() + env.SLOT_HOLD_MINUTES * 60 * 1000);
    await slot.save();

    return appointment;
  },

  async listByRole(user: { id: string; role: UserRole; doctorProfileId?: string }, status?: string) {
    const filter: Record<string, unknown> = {};
    if (status && status !== "all") {
      filter.status = status;
    }

    if (user.role === USER_ROLES.USER) {
      filter.patientId = user.id;
    } else if (user.role === USER_ROLES.OPERATOR) {
      if (user.doctorProfileId) {
        filter.doctorId = user.doctorProfileId;
      } else {
        filter.doctorUserId = user.id;
      }
    }
    // Admin sees all

    const appointments = await Appointment.find(filter)
      .populate("patientId", "name email phone avatarUrl medicalHistory")
      .populate("doctorId", "doctorName departmentName specialization registrationNumber clinicAffiliation locationCity avatarUrl")
      .sort({ createdAt: -1 })
      .lean();

    if (user.role === USER_ROLES.USER) {
      const ids = appointments.map((a) => a._id);
      const reviews = await Review.find({ appointmentId: { $in: ids } })
        .select("appointmentId rating")
        .lean();
      const reviewMap = new Map(reviews.map((r) => [r.appointmentId.toString(), r.rating]));
      return appointments.map((appt) => ({
        ...appt,
        userRating: reviewMap.get(appt._id.toString()) ?? null,
      }));
    }

    return appointments;
  },

  async getById(id: string, user: { id: string; role: UserRole; doctorProfileId?: string }) {
    const appointment = await Appointment.findById(id)
      .populate("patientId", "name email phone avatarUrl medicalHistory")
      .populate("doctorId", "doctorName departmentName specialization registrationNumber clinicAffiliation locationCity avatarUrl")
      .lean();

    if (!appointment) {
      throw ApiError.notFound("Appointment not found.");
    }

    const patientObjId =
      typeof appointment.patientId === "object" && appointment.patientId !== null
        ? (appointment.patientId as { _id: { toString(): string } })._id.toString()
        : String(appointment.patientId);

    const isOwnerPatient = patientObjId === user.id;
    const isOwnerDoctor = appointment.doctorUserId.toString() === user.id;
    const isAdmin = user.role === USER_ROLES.ADMIN;

    if (!isOwnerPatient && !isOwnerDoctor && !isAdmin) {
      throw ApiError.forbidden("You do not have access to this appointment.");
    }

    const payment = await Payment.findOne({ appointmentId: appointment._id })
      .sort({ createdAt: -1 })
      .lean();

    return { appointment, payment };
  },

  async cancelAppointment(
    id: string,
    user: { id: string; role: UserRole },
    reason?: string
  ) {
    const appointment = await Appointment.findById(id);
    if (!appointment) throw ApiError.notFound("Appointment not found.");

    const isOwner = appointment.patientId.toString() === user.id;
    const isAdmin = user.role === USER_ROLES.ADMIN;
    if (!isOwner && !isAdmin) {
      throw ApiError.forbidden("You are not authorized to cancel this appointment.");
    }

    if (user.role !== USER_ROLES.ADMIN && appointment.status !== APPOINTMENT_STATUS.PENDING) {
      throw ApiError.badRequest(
        "Only pending (unpaid) appointments can be cancelled online. Please contact support for confirmed bookings."
      );
    }

    appointment.status = APPOINTMENT_STATUS.CANCELLED;
    appointment.cancellationReason = reason || "Cancelled by patient.";
    await appointment.save();

    // Release the slot back to available if it was held/booked by this appointment
    const slot = await Slot.findById(appointment.slotId);
    if (slot && slot.status !== SLOT_STATUS.CANCELLED) {
      const otherConfirmed = await Appointment.findOne({
        slotId: slot._id,
        status: { $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.IN_PROGRESS] },
      });
      if (!otherConfirmed) {
        slot.status = SLOT_STATUS.AVAILABLE;
        slot.heldUntil = null;
        await slot.save();
      }
    }

    return appointment;
  },

  async updateStatus(
    id: string,
    doctorUserId: string,
    payload: {
      status?: AppointmentStatus;
      attendanceStatus?: AttendanceStatus;
      meetingLink?: string;
    }
  ) {
    const appointment = await Appointment.findById(id);
    if (!appointment) throw ApiError.notFound("Appointment not found.");
    if (appointment.doctorUserId.toString() !== doctorUserId) {
      throw ApiError.forbidden("You can only update appointments in your own queue.");
    }
    if (appointment.status === APPOINTMENT_STATUS.CANCELLED) {
      throw ApiError.badRequest("Cancelled appointments cannot be updated.");
    }
    if (appointment.status === APPOINTMENT_STATUS.COMPLETED && payload.status && payload.status !== APPOINTMENT_STATUS.COMPLETED) {
      throw ApiError.badRequest("Completed consultations cannot be reverted to an earlier status.");
    }
    if (
      appointment.status === APPOINTMENT_STATUS.PENDING &&
      payload.status &&
      payload.status !== APPOINTMENT_STATUS.CONFIRMED
    ) {
      throw ApiError.badRequest("Unpaid pending bookings must be confirmed via verified payment first.");
    }

    if (payload.status) appointment.status = payload.status;
    if (payload.attendanceStatus) appointment.attendanceStatus = payload.attendanceStatus;
    if (payload.meetingLink !== undefined) appointment.meetingLink = payload.meetingLink;
    await appointment.save();

    return appointment;
  },

  async issuePrescription(
    id: string,
    doctorUserId: string,
    payload: {
      diagnosis: string;
      medicines: Array<{
        medicine: string;
        dosage: string;
        duration: string;
        instructions?: string;
      }>;
      advice: string;
      followUpDate?: string;
      consultationNotes?: string;
    }
  ) {
    const appointment = await Appointment.findById(id);
    if (!appointment) throw ApiError.notFound("Appointment not found.");
    if (appointment.doctorUserId.toString() !== doctorUserId) {
      throw ApiError.forbidden("You can only prescribe for patients in your own queue.");
    }

    appointment.prescription = {
      diagnosis: payload.diagnosis,
      medicines: payload.medicines,
      advice: payload.advice,
      followUpDate: payload.followUpDate || "",
      issuedAt: new Date(),
    };
    if (payload.consultationNotes !== undefined) {
      appointment.consultationNotes = payload.consultationNotes;
    }
    if (
      appointment.status === APPOINTMENT_STATUS.CONFIRMED ||
      appointment.status === APPOINTMENT_STATUS.IN_PROGRESS
    ) {
      appointment.status = APPOINTMENT_STATUS.COMPLETED;
    }
    await appointment.save();

    return appointment;
  },
};
