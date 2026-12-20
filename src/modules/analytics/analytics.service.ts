import mongoose from "mongoose";
import { Appointment } from "../appointments/appointment.model.js";
import { Payment } from "../payments/payment.model.js";
import { Review } from "../reviews/review.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
  USER_ROLES,
  type UserRole,
} from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";

export const analyticsService = {
  /**
   * Challenge 1: MongoDB Aggregation Pipeline (GET /api/analytics/operator)
   * Utilizes $match, $group, and $project to compute total revenue,
   * monthly appointment volume, and average patient ratings per doctor.
   */
  async getOperatorAnalytics(
    user: { id: string; role: UserRole; doctorProfileId?: string },
    targetDoctorId?: string
  ) {
    let doctorFilterId: mongoose.Types.ObjectId | null = null;

    if (user.role === USER_ROLES.OPERATOR) {
      const doctor = await DoctorProfile.findOne({ userId: user.id }).select("_id");
      if (!doctor) {
        throw ApiError.notFound("Doctor profile not found for this account.");
      }
      doctorFilterId = doctor._id;
    } else if (user.role === USER_ROLES.ADMIN && targetDoctorId) {
      doctorFilterId = new mongoose.Types.ObjectId(targetDoctorId);
    }

    const matchScope = doctorFilterId ? { doctorId: doctorFilterId } : {};

    const [revenueAgg, monthlyVolumeAgg, ratingAgg, statusBreakdownAgg] =
      await Promise.all([
        // Total revenue aggregation ($match -> $group -> $project)
        Payment.aggregate([
          {
            $match: {
              ...matchScope,
              status: PAYMENT_STATUS.PAID,
            },
          },
          {
            $group: {
              _id: "$doctorId",
              totalRevenue: { $sum: "$amount" },
              paidTransactions: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              doctorId: "$_id",
              totalRevenue: { $round: ["$totalRevenue", 2] },
              paidTransactions: 1,
            },
          },
        ]),

        // Monthly appointment volume ($match -> $group -> $project)
        Appointment.aggregate([
          {
            $match: matchScope,
          },
          {
            $group: {
              _id: { $substr: ["$date", 0, 7] }, // YYYY-MM
              appointments: { $sum: 1 },
              completed: {
                $sum: {
                  $cond: [{ $eq: ["$status", APPOINTMENT_STATUS.COMPLETED] }, 1, 0],
                },
              },
              revenue: {
                $sum: {
                  $cond: [{ $eq: ["$paymentStatus", PAYMENT_STATUS.PAID] }, "$feeAmount", 0],
                },
              },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              month: "$_id",
              appointments: 1,
              completed: 1,
              revenue: { $round: ["$revenue", 2] },
            },
          },
        ]),

        // Average patient rating ($match -> $group -> $project)
        Review.aggregate([
          { $match: matchScope },
          {
            $group: {
              _id: "$doctorId",
              averageRating: { $avg: "$rating" },
              totalReviews: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              doctorId: "$_id",
              averageRating: { $round: ["$averageRating", 2] },
              totalReviews: 1,
            },
          },
        ]),

        // Appointment status breakdown
        Appointment.aggregate([
          { $match: matchScope },
          {
            $group: {
              _id: "$status",
              count: { $sum: 1 },
            },
          },
          {
            $project: {
              _id: 0,
              status: "$_id",
              count: 1,
            },
          },
        ]),
      ]);

    const totalRevenue = revenueAgg.reduce((sum, r) => sum + (r.totalRevenue || 0), 0);
    const paidTransactions = revenueAgg.reduce(
      (sum, r) => sum + (r.paidTransactions || 0),
      0
    );
    const totalAppointments = statusBreakdownAgg.reduce((sum, s) => sum + s.count, 0);
    const completedAppointments =
      statusBreakdownAgg.find((s) => s.status === APPOINTMENT_STATUS.COMPLETED)?.count || 0;
    const totalReviews = ratingAgg.reduce((sum, r) => sum + r.totalReviews, 0);
    const averageRating =
      totalReviews > 0
        ? Number(
            (
              ratingAgg.reduce((sum, r) => sum + r.averageRating * r.totalReviews, 0) /
              totalReviews
            ).toFixed(2)
          )
        : 0;

    return {
      summary: {
        totalRevenue,
        paidTransactions,
        totalAppointments,
        completedAppointments,
        averageRating,
        totalReviews,
      },
      monthlyAppointmentVolume: monthlyVolumeAgg,
      statusBreakdown: statusBreakdownAgg,
      perDoctorMetrics: {
        revenue: revenueAgg,
        ratings: ratingAgg,
      },
    };
  },
};
