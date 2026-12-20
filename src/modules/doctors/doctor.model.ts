import mongoose, { Schema, type Document, type Types } from "mongoose";
import {
  CONSULTATION_MODES,
  VERIFICATION_STATUS,
  type ConsultationMode,
  type VerificationStatus,
} from "../../types/enums.js";

export interface IDoctorProfile extends Document {
  userId: Types.ObjectId;
  departmentId?: Types.ObjectId;
  doctorName: string;
  departmentName: string;
  specialization: string;
  clinicAffiliation: string;
  conditionsTreated: string[];
  registrationNumber: string;
  qualifications: string[];
  experienceYears: number;
  locationCity: string;
  chamberAddress: string;
  baseConsultationFee: number;
  modes: ConsultationMode[];
  licenseDocumentUrl: string;
  avatarUrl: string;
  bio: string;
  verificationStatus: VerificationStatus;
  isVerified: boolean;
  rejectionReason: string;
  averageRating: number;
  totalReviews: number;
  createdAt: Date;
  updatedAt: Date;
}

const doctorProfileSchema = new Schema<IDoctorProfile>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      index: true,
    },
    doctorName: {
      type: String,
      required: true,
      trim: true,
    },
    departmentName: {
      type: String,
      default: "General Medicine",
      trim: true,
      index: true,
    },
    specialization: {
      type: String,
      default: "General Physician",
      trim: true,
    },
    clinicAffiliation: {
      type: String,
      default: "CareSync Partner Clinic",
      trim: true,
    },
    conditionsTreated: {
      type: [String],
      default: [],
    },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    qualifications: {
      type: [String],
      default: [],
    },
    experienceYears: {
      type: Number,
      default: 0,
      min: 0,
    },
    locationCity: {
      type: String,
      default: "Dhaka",
      trim: true,
      index: true,
    },
    chamberAddress: {
      type: String,
      default: "",
      trim: true,
    },
    baseConsultationFee: {
      type: Number,
      default: 1000,
      min: 0,
      index: true,
    },
    modes: {
      type: [String],
      enum: Object.values(CONSULTATION_MODES),
      default: [CONSULTATION_MODES.IN_PERSON, CONSULTATION_MODES.ONLINE],
    },
    licenseDocumentUrl: {
      type: String,
      default: "",
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: "",
      trim: true,
    },
    bio: {
      type: String,
      default: "",
      maxlength: 2000,
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
      index: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
      index: true,
    },
    rejectionReason: {
      type: String,
      default: "",
    },
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    totalReviews: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  { timestamps: true }
);

// Compound index for Challenge 4 multi-field search & filtering
doctorProfileSchema.index({
  verificationStatus: 1,
  departmentName: 1,
  locationCity: 1,
  baseConsultationFee: 1,
});
doctorProfileSchema.index({
  doctorName: "text",
  specialization: "text",
  departmentName: "text",
  conditionsTreated: "text",
  clinicAffiliation: "text",
});

export const DoctorProfile = mongoose.model<IDoctorProfile>(
  "DoctorProfile",
  doctorProfileSchema
);
