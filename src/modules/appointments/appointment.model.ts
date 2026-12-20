import mongoose, { Schema, type Document, type Types } from "mongoose";
import {
  APPOINTMENT_STATUS,
  ATTENDANCE_STATUS,
  CONSULTATION_MODES,
  PAYMENT_STATUS,
  type AppointmentStatus,
  type AttendanceStatus,
  type ConsultationMode,
  type PaymentStatus,
} from "../../types/enums.js";

export interface IPrescriptionItem {
  medicine: string;
  dosage: string;
  duration: string;
  instructions?: string;
}

export interface IPrescription {
  diagnosis: string;
  medicines: IPrescriptionItem[];
  advice: string;
  followUpDate?: string;
  issuedAt: Date;
}

export interface IAppointment extends Document {
  bookingReference: string;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  doctorUserId: Types.ObjectId;
  slotId: Types.ObjectId;
  doctorName: string;
  clinicAffiliation: string;
  departmentName: string;
  date: string;
  startTime: string;
  endTime: string;
  mode: ConsultationMode;
  feeAmount: number;
  symptoms: string;
  medicalHistorySnapshot: string;
  attendanceStatus: AttendanceStatus;
  status: AppointmentStatus;
  paymentStatus: PaymentStatus;
  meetingLink: string;
  prescription?: IPrescription;
  consultationNotes: string;
  cancellationReason: string;
  createdAt: Date;
  updatedAt: Date;
}

const prescriptionItemSchema = new Schema<IPrescriptionItem>(
  {
    medicine: { type: String, required: true, trim: true },
    dosage: { type: String, required: true, trim: true },
    duration: { type: String, required: true, trim: true },
    instructions: { type: String, default: "", trim: true },
  },
  { _id: false }
);

const appointmentSchema = new Schema<IAppointment>(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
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
    slotId: {
      type: Schema.Types.ObjectId,
      ref: "Slot",
      required: true,
      index: true,
    },
    doctorName: {
      type: String,
      required: true,
    },
    clinicAffiliation: {
      type: String,
      required: true,
    },
    departmentName: {
      type: String,
      default: "",
    },
    date: {
      type: String,
      required: true,
      index: true,
    },
    startTime: {
      type: String,
      required: true,
    },
    endTime: {
      type: String,
      required: true,
    },
    mode: {
      type: String,
      enum: Object.values(CONSULTATION_MODES),
      required: true,
    },
    feeAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    symptoms: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    medicalHistorySnapshot: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    attendanceStatus: {
      type: String,
      enum: Object.values(ATTENDANCE_STATUS),
      default: ATTENDANCE_STATUS.PENDING,
    },
    status: {
      type: String,
      enum: Object.values(APPOINTMENT_STATUS),
      default: APPOINTMENT_STATUS.PENDING,
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.UNPAID,
      index: true,
    },
    meetingLink: {
      type: String,
      default: "",
    },
    prescription: {
      diagnosis: { type: String, default: "" },
      medicines: { type: [prescriptionItemSchema], default: [] },
      advice: { type: String, default: "" },
      followUpDate: { type: String, default: "" },
      issuedAt: { type: Date },
    },
    consultationNotes: {
      type: String,
      default: "",
      maxlength: 5000,
    },
    cancellationReason: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

// Challenge 2: Database-level double-booking guard for Confirmed appointments
appointmentSchema.index(
  { doctorId: 1, date: 1, startTime: 1 },
  {
    unique: true,
    partialFilterExpression: { status: APPOINTMENT_STATUS.CONFIRMED },
    name: "unique_confirmed_doctor_slot",
  }
);

export const Appointment = mongoose.model<IAppointment>(
  "Appointment",
  appointmentSchema
);
