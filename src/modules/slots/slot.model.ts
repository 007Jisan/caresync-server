import mongoose, { Schema, type Document, type Types } from "mongoose";
import {
  CONSULTATION_MODES,
  SLOT_STATUS,
  type ConsultationMode,
  type SlotStatus,
} from "../../types/enums.js";

export interface ISlot extends Document {
  doctorId: Types.ObjectId;
  doctorUserId: Types.ObjectId;
  doctorName: string;
  clinicAffiliation: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  consultationFee: number;
  mode: ConsultationMode;
  status: SlotStatus;
  heldUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const slotSchema = new Schema<ISlot>(
  {
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      index: true,
    },
    doctorUserId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    doctorName: {
      type: String,
      required: true,
      trim: true,
    },
    clinicAffiliation: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
      index: true,
    },
    startTime: {
      type: String,
      required: true,
      match: /^\d{2}:\d{2}$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^\d{2}:\d{2}$/,
    },
    consultationFee: {
      type: Number,
      required: true,
      min: 0,
    },
    mode: {
      type: String,
      enum: Object.values(CONSULTATION_MODES),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(SLOT_STATUS),
      default: SLOT_STATUS.AVAILABLE,
      index: true,
    },
    heldUntil: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

slotSchema.index({ doctorId: 1, date: 1, startTime: 1, endTime: 1 });

export const Slot = mongoose.model<ISlot>("Slot", slotSchema);
