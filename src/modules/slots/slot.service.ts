import { Slot } from "./slot.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { Appointment } from "../appointments/appointment.model.js";
import {
  APPOINTMENT_STATUS,
  SLOT_STATUS,
  type ConsultationMode,
} from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import {
  getTodayDateString,
  isSlotInPast,
  isValidTimeRange,
  rangesOverlap,
} from "../../utils/timeSlot.js";
import { env } from "../../config/env.js";

async function resolveOperatorDoctor(userId: string) {
  const doctor = await DoctorProfile.findOne({ userId });
  if (!doctor) {
    throw ApiError.notFound(
      "Doctor profile not found. Please complete your specialist profile first."
    );
  }
  return doctor;
}

export const slotService = {
  async listPublicSlots(query: {
    doctorId?: string;
    date?: string;
    mode?: ConsultationMode;
  }) {
    const today = getTodayDateString(env.APP_TIMEZONE);
    const now = new Date();
    const filter: Record<string, unknown> = {
      date: query.date ? { $eq: query.date, $gte: today } : { $gte: today },
      $or: [
        { status: SLOT_STATUS.AVAILABLE },
        { status: SLOT_STATUS.HELD, heldUntil: { $lt: now } },
      ],
    };
    if (query.doctorId) filter.doctorId = query.doctorId;
    if (query.mode) filter.mode = query.mode;

    const slots = await Slot.find(filter).sort({ date: 1, startTime: 1 }).limit(100).lean();
    return slots.filter((slot) => !isSlotInPast(slot.date, slot.startTime, env.APP_TIMEZONE));
  },

  async listMySlots(userId: string) {
    const doctor = await resolveOperatorDoctor(userId);
    const slots = await Slot.find({ doctorId: doctor._id })
      .sort({ date: -1, startTime: 1 })
      .lean();
    return slots;
  },

  /**
   * PRD Requirement: During slot creation, doctorId, clinicAffiliation, and doctorName
   * are automatically injected from the active user session token / verified DB record.
   * Prevents overlapping/multiple slot creation in the same time range.
   */
  async createSlot(
    sessionUser: { id: string; doctorName?: string; clinicAffiliation?: string },
    payload: {
      date: string;
      startTime: string;
      endTime: string;
      consultationFee: number;
      mode: ConsultationMode;
    }
  ) {
    if (!isValidTimeRange(payload.startTime, payload.endTime)) {
      throw ApiError.badRequest("End time must be later than start time.");
    }
    if (isSlotInPast(payload.date, payload.startTime, env.APP_TIMEZONE)) {
      throw ApiError.badRequest("Cannot create a consultation slot in the past.");
    }

    const doctor = await resolveOperatorDoctor(sessionUser.id);

    // Check overlapping slots for this doctor on the same date
    const existingSlots = await Slot.find({
      doctorId: doctor._id,
      date: payload.date,
      status: { $ne: SLOT_STATUS.CANCELLED },
    }).lean();

    const conflict = existingSlots.find((s) =>
      rangesOverlap(payload.startTime, payload.endTime, s.startTime, s.endTime)
    );
    if (conflict) {
      throw ApiError.conflict(
        `Time slot overlaps with an existing slot (${conflict.startTime} - ${conflict.endTime}).`
      );
    }

    return Slot.create({
      doctorId: doctor._id,
      doctorUserId: doctor.userId,
      doctorName: doctor.doctorName || sessionUser.doctorName || "Specialist",
      clinicAffiliation:
        doctor.clinicAffiliation || sessionUser.clinicAffiliation || "CareSync Clinic",
      date: payload.date,
      startTime: payload.startTime,
      endTime: payload.endTime,
      consultationFee: payload.consultationFee,
      mode: payload.mode,
      status: SLOT_STATUS.AVAILABLE,
    });
  },

  async updateSlot(
    userId: string,
    slotId: string,
    payload: Partial<{
      date: string;
      startTime: string;
      endTime: string;
      consultationFee: number;
      mode: ConsultationMode;
    }>
  ) {
    const doctor = await resolveOperatorDoctor(userId);
    const slot = await Slot.findById(slotId);
    if (!slot) throw ApiError.notFound("Slot not found.");
    if (slot.doctorId.toString() !== doctor._id.toString()) {
      throw ApiError.forbidden("You can only edit your own consultation slots.");
    }

    const activeBooking = await Appointment.findOne({
      slotId: slot._id,
      status: { $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.IN_PROGRESS] },
    });
    if (activeBooking) {
      throw ApiError.conflict("Cannot edit a slot that already has a confirmed booking.");
    }

    const nextDate = payload.date ?? slot.date;
    const nextStart = payload.startTime ?? slot.startTime;
    const nextEnd = payload.endTime ?? slot.endTime;

    if (!isValidTimeRange(nextStart, nextEnd)) {
      throw ApiError.badRequest("End time must be later than start time.");
    }
    if (isSlotInPast(nextDate, nextStart, env.APP_TIMEZONE)) {
      throw ApiError.badRequest("Updated slot time cannot be in the past.");
    }

    const otherSlots = await Slot.find({
      _id: { $ne: slot._id },
      doctorId: doctor._id,
      date: nextDate,
      status: { $ne: SLOT_STATUS.CANCELLED },
    }).lean();

    const conflict = otherSlots.find((s) =>
      rangesOverlap(nextStart, nextEnd, s.startTime, s.endTime)
    );
    if (conflict) {
      throw ApiError.conflict(
        `Updated slot overlaps with an existing slot (${conflict.startTime} - ${conflict.endTime}).`
      );
    }

    slot.date = nextDate;
    slot.startTime = nextStart;
    slot.endTime = nextEnd;
    if (payload.consultationFee !== undefined) slot.consultationFee = payload.consultationFee;
    if (payload.mode !== undefined) slot.mode = payload.mode;
    await slot.save();

    return slot;
  },

  async deleteSlot(userId: string, slotId: string) {
    const doctor = await resolveOperatorDoctor(userId);
    const slot = await Slot.findById(slotId);
    if (!slot) throw ApiError.notFound("Slot not found.");
    if (slot.doctorId.toString() !== doctor._id.toString()) {
      throw ApiError.forbidden("You can only remove your own consultation slots.");
    }

    const activeBooking = await Appointment.findOne({
      slotId: slot._id,
      status: {
        $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.IN_PROGRESS],
      },
    });
    if (activeBooking) {
      throw ApiError.conflict("Cannot delete a slot with a confirmed or in-progress booking.");
    }

    await Slot.findByIdAndDelete(slotId);
  },
};
