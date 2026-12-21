import type { SortOrder } from "mongoose";
import { DoctorProfile } from "./doctor.model.js";
import { Department } from "../departments/department.model.js";
import { Slot } from "../slots/slot.model.js";
import { Review } from "../reviews/review.model.js";
import { User } from "../users/user.model.js";
import { SLOT_STATUS, VERIFICATION_STATUS } from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import { escapeRegex, getTodayDateString } from "../../utils/timeSlot.js";
import { env } from "../../config/env.js";

export interface DoctorSearchQuery {
  search?: string;
  department?: string;
  location?: string;
  mode?: "In-Person" | "Online";
  minFee?: number;
  maxFee?: number;
  verified?: "true" | "false";
  sort?: "rating_desc" | "fee_asc" | "fee_desc" | "experience_desc" | "newest";
  page?: number;
  limit?: number;
}

export const doctorService = {
  /**
   * Challenge 4: Compound multi-field filtering (department, min/max fee, location,
   * search/condition, mode) with sorting and server-side .skip() and .limit() pagination.
   */
  async searchDoctors(query: DoctorSearchQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(query.limit) || 9));
    const skip = (page - 1) * limit;

    // Exclude suspended doctor user accounts
    const suspendedUsers = await User.find({ isSuspended: true }).select("_id").lean();
    const suspendedUserIds = suspendedUsers.map((u) => u._id);

    const filter: Record<string, unknown> = {
      verificationStatus: VERIFICATION_STATUS.APPROVED,
    };

    if (suspendedUserIds.length > 0) {
      filter.userId = { $nin: suspendedUserIds };
    }

    if (query.department && query.department.toLowerCase() !== "all") {
      filter.departmentName = new RegExp(`^${escapeRegex(query.department)}$`, "i");
    }

    if (query.location && query.location.toLowerCase() !== "all") {
      filter.locationCity = new RegExp(escapeRegex(query.location), "i");
    }

    if (query.mode) {
      filter.modes = query.mode;
    }

    if (query.verified === "true") {
      filter.isVerified = true;
    }

    if (query.minFee !== undefined || query.maxFee !== undefined) {
      const feeFilter: Record<string, number> = {};
      if (query.minFee !== undefined && Number.isFinite(Number(query.minFee))) {
        feeFilter.$gte = Number(query.minFee);
      }
      if (query.maxFee !== undefined && Number.isFinite(Number(query.maxFee))) {
        feeFilter.$lte = Number(query.maxFee);
      }
      if (Object.keys(feeFilter).length > 0) {
        filter.baseConsultationFee = feeFilter;
      }
    }

    if (query.search && query.search.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), "i");
      filter.$or = [
        { doctorName: regex },
        { departmentName: regex },
        { specialization: regex },
        { clinicAffiliation: regex },
        { locationCity: regex },
        { conditionsTreated: regex },
      ];
    }

    let sortSpec: Record<string, SortOrder> = { averageRating: -1, totalReviews: -1 };
    switch (query.sort) {
      case "fee_asc":
        sortSpec = { baseConsultationFee: 1, averageRating: -1 };
        break;
      case "fee_desc":
        sortSpec = { baseConsultationFee: -1, averageRating: -1 };
        break;
      case "experience_desc":
        sortSpec = { experienceYears: -1, averageRating: -1 };
        break;
      case "newest":
        sortSpec = { createdAt: -1 };
        break;
      default:
        sortSpec = { averageRating: -1, totalReviews: -1 };
        break;
    }

    const [doctors, total, cities] = await Promise.all([
      DoctorProfile.find(filter)
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .select("-licenseDocumentUrl -rejectionReason")
        .lean(),
      DoctorProfile.countDocuments(filter),
      DoctorProfile.distinct("locationCity", {
        verificationStatus: VERIFICATION_STATUS.APPROVED,
      }),
    ]);

    return {
      doctors,
      locations: cities.filter(Boolean).sort(),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  },

  async getFeatured(limit = 6) {
    const suspendedUsers = await User.find({ isSuspended: true }).select("_id").lean();
    const suspendedIds = suspendedUsers.map((u) => u._id);

    const filter: Record<string, unknown> = {
      verificationStatus: VERIFICATION_STATUS.APPROVED,
      isVerified: true,
    };
    if (suspendedIds.length > 0) {
      filter.userId = { $nin: suspendedIds };
    }

    return DoctorProfile.find(filter)
      .sort({ averageRating: -1, totalReviews: -1, experienceYears: -1 })
      .limit(limit)
      .select("-licenseDocumentUrl -rejectionReason")
      .lean();
  },

  async getById(id: string) {
    const doctor = await DoctorProfile.findOne({
      _id: id,
      verificationStatus: VERIFICATION_STATUS.APPROVED,
    })
      .select("-licenseDocumentUrl -rejectionReason")
      .lean();
    if (!doctor) {
      throw ApiError.notFound("Verified specialist profile not found.");
    }

    const ownerUser = await User.findById(doctor.userId).select("isSuspended").lean();
    if (ownerUser?.isSuspended) {
      throw ApiError.notFound("This specialist is currently unavailable.");
    }

    const today = getTodayDateString(env.APP_TIMEZONE);
    const now = new Date();

    const [slots, reviews] = await Promise.all([
      Slot.find({
        doctorId: doctor._id,
        date: { $gte: today },
        $or: [
          { status: SLOT_STATUS.AVAILABLE },
          { status: SLOT_STATUS.HELD, heldUntil: { $lt: now } },
        ],
      })
        .sort({ date: 1, startTime: 1 })
        .limit(60)
        .lean(),
      Review.find({ doctorId: doctor._id })
        .sort({ createdAt: -1 })
        .limit(20)
        .lean(),
    ]);

    return {
      doctor,
      slots,
      reviews,
    };
  },

  async getMyDoctorProfile(userId: string) {
    const doctor = await DoctorProfile.findOne({ userId }).lean();
    if (!doctor) {
      throw ApiError.notFound("Doctor profile not found for this account.");
    }
    return doctor;
  },

  async updateMyDoctorProfile(
    userId: string,
    payload: Record<string, unknown>
  ) {
    const update: Record<string, unknown> = { ...payload };

    if (typeof payload.departmentName === "string") {
      const dept = await Department.findOne({
        name: { $regex: `^${escapeRegex(payload.departmentName)}$`, $options: "i" },
      });
      if (dept) {
        update.departmentId = dept._id;
        update.departmentName = dept.name;
      }
    }

    const doctor = await DoctorProfile.findOneAndUpdate(
      { userId },
      { $set: update },
      { new: true, runValidators: true }
    );
    if (!doctor) {
      throw ApiError.notFound("Doctor profile not found.");
    }

    if (typeof payload.doctorName === "string" || typeof payload.avatarUrl === "string") {
      await User.findByIdAndUpdate(userId, {
        $set: {
          ...(typeof payload.doctorName === "string" ? { name: payload.doctorName } : {}),
          ...(typeof payload.avatarUrl === "string" ? { avatarUrl: payload.avatarUrl } : {}),
        },
      });
    }

    return doctor;
  },
};
