import mongoose from "mongoose";
import { Review } from "./review.model.js";
import { Appointment } from "../appointments/appointment.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { APPOINTMENT_STATUS } from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";

export const reviewService = {
  async listByDoctor(doctorId: string) {
    return Review.find({ doctorId }).sort({ createdAt: -1 }).limit(30).lean();
  },

  async listTestimonials() {
    const featured = await Review.find({ rating: { $gte: 4 } })
      .sort({ isFeaturedTestimonial: -1, createdAt: -1 })
      .limit(8)
      .populate("doctorId", "doctorName departmentName specialization")
      .lean();
    return featured;
  },

  async create(
    patientId: string,
    patientName: string,
    payload: { appointmentId: string; rating: number; comment: string }
  ) {
    const appointment = await Appointment.findById(payload.appointmentId);
    if (!appointment) {
      throw ApiError.notFound("Appointment not found.");
    }
    if (appointment.patientId.toString() !== patientId) {
      throw ApiError.forbidden("You can only review your own completed consultations.");
    }
    if (appointment.status !== APPOINTMENT_STATUS.COMPLETED) {
      throw ApiError.badRequest("You can only submit a review after the consultation is completed.");
    }

    const existing = await Review.findOne({ appointmentId: appointment._id });
    if (existing) {
      throw ApiError.conflict("You have already submitted a review for this consultation.");
    }

    const review = await Review.create({
      appointmentId: appointment._id,
      doctorId: appointment.doctorId,
      patientId: appointment.patientId,
      patientName,
      rating: payload.rating,
      comment: payload.comment,
    });

    // Recompute doctor averageRating & totalReviews via aggregation
    const stats = await Review.aggregate<{ avgRating: number; count: number }>([
      { $match: { doctorId: new mongoose.Types.ObjectId(appointment.doctorId.toString()) } },
      {
        $group: {
          _id: "$doctorId",
          avgRating: { $avg: "$rating" },
          count: { $sum: 1 },
        },
      },
    ]);

    if (stats[0]) {
      await DoctorProfile.findByIdAndUpdate(appointment.doctorId, {
        $set: {
          averageRating: Number(stats[0].avgRating.toFixed(2)),
          totalReviews: stats[0].count,
        },
      });
    }

    return review;
  },
};
