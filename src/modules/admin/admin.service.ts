import { User } from "../users/user.model.js";
import { DoctorProfile } from "../doctors/doctor.model.js";
import { Appointment } from "../appointments/appointment.model.js";
import { Payment } from "../payments/payment.model.js";
import { SupportTicket } from "../tickets/ticket.model.js";
import {
  APPOINTMENT_STATUS,
  PAYMENT_STATUS,
  USER_ROLES,
  VERIFICATION_STATUS,
  type TicketStatus,
  type UserRole,
  type VerificationStatus,
} from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import { escapeRegex } from "../../utils/timeSlot.js";

export const adminService = {
  async getOverviewAnalytics() {
    const [
      revenueAgg,
      totalUsers,
      totalDoctors,
      pendingDoctors,
      activeAppointments,
      totalAppointments,
      topSpecialties,
      monthlyRevenue,
    ] = await Promise.all([
      Payment.aggregate([
        { $match: { status: PAYMENT_STATUS.PAID } },
        {
          $group: {
            _id: null,
            totalRevenue: { $sum: "$amount" },
            count: { $sum: 1 },
          },
        },
      ]),
      User.countDocuments(),
      DoctorProfile.countDocuments(),
      DoctorProfile.countDocuments({ verificationStatus: VERIFICATION_STATUS.PENDING }),
      Appointment.countDocuments({
        status: {
          $in: [
            APPOINTMENT_STATUS.PENDING,
            APPOINTMENT_STATUS.CONFIRMED,
            APPOINTMENT_STATUS.IN_PROGRESS,
          ],
        },
      }),
      Appointment.countDocuments(),
      Appointment.aggregate([
        { $match: { departmentName: { $ne: "" } } },
        {
          $group: {
            _id: "$departmentName",
            bookings: { $sum: 1 },
            revenue: {
              $sum: {
                $cond: [{ $eq: ["$paymentStatus", PAYMENT_STATUS.PAID] }, "$feeAmount", 0],
              },
            },
          },
        },
        { $sort: { bookings: -1 } },
        { $limit: 6 },
        {
          $project: {
            _id: 0,
            department: "$_id",
            bookings: 1,
            revenue: { $round: ["$revenue", 2] },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { status: PAYMENT_STATUS.PAID } },
        {
          $group: {
            _id: {
              $dateToString: {
                format: "%Y-%m",
                date: { $ifNull: ["$paidAt", "$createdAt"] },
              },
            },
            revenue: { $sum: "$amount" },
            transactions: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            month: "$_id",
            revenue: { $round: ["$revenue", 2] },
            transactions: 1,
          },
        },
      ]),
    ]);

    return {
      summary: {
        totalRevenue: revenueAgg[0]?.totalRevenue || 0,
        paidTransactions: revenueAgg[0]?.count || 0,
        totalUsers,
        totalDoctors,
        pendingDoctors,
        activeAppointments,
        totalAppointments,
      },
      topSpecialties,
      monthlyRevenue,
    };
  },

  async listDoctors(status?: string, search?: string) {
    const filter: Record<string, unknown> =
      status && status !== "all" ? { verificationStatus: status } : {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { doctorName: regex },
        { departmentName: regex },
        { clinicAffiliation: regex },
        { registrationNumber: regex },
      ];
    }
    return DoctorProfile.find(filter)
      .populate("userId", "name email isSuspended phone avatarUrl createdAt")
      .sort({ createdAt: -1 })
      .lean();
  },

  async deleteDoctorListing(doctorId: string) {
    const doctor = await DoctorProfile.findByIdAndDelete(doctorId);
    if (!doctor) throw ApiError.notFound("Doctor listing not found.");
    return doctor;
  },

  async verifyDoctor(
    doctorId: string,
    payload: {
      verificationStatus?: VerificationStatus;
      isVerified?: boolean;
      rejectionReason?: string;
    }
  ) {
    const doctor = await DoctorProfile.findById(doctorId);
    if (!doctor) throw ApiError.notFound("Doctor profile not found.");

    if (payload.verificationStatus) {
      doctor.verificationStatus = payload.verificationStatus;
      if (payload.verificationStatus === VERIFICATION_STATUS.APPROVED && payload.isVerified === undefined) {
        doctor.isVerified = true;
      }
      if (payload.verificationStatus === VERIFICATION_STATUS.REJECTED) {
        doctor.isVerified = false;
      }
    }
    if (payload.isVerified !== undefined) {
      doctor.isVerified = payload.isVerified;
    }
    if (payload.rejectionReason !== undefined) {
      doctor.rejectionReason = payload.rejectionReason;
    }
    await doctor.save();
    return doctor;
  },

  async toggleDoctorAccountStatus(doctorId: string, isSuspended: boolean) {
    const doctor = await DoctorProfile.findById(doctorId);
    if (!doctor) throw ApiError.notFound("Doctor profile not found.");
    const user = await User.findByIdAndUpdate(
      doctor.userId,
      { $set: { isSuspended } },
      { new: true }
    );
    return { doctor, user };
  },

  async listUsers(page = 1, limit = 20, search?: string, role?: string) {
    const safePage = Math.max(1, page);
    const safeLimit = Math.min(100, Math.max(1, limit));
    const skip = (safePage - 1) * safeLimit;
    const filter: Record<string, unknown> = {};
    if (role && role !== "all") {
      filter.role = role;
    }
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit).lean(),
      User.countDocuments(filter),
    ]);
    return {
      users,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.max(1, Math.ceil(total / safeLimit)),
      },
    };
  },

  async updateUserRole(targetUserId: string, actorId: string, role: UserRole) {
    if (targetUserId === actorId && role !== USER_ROLES.ADMIN) {
      throw ApiError.badRequest("Admins cannot demote their own account.");
    }
    const user = await User.findByIdAndUpdate(
      targetUserId,
      { $set: { role } },
      { new: true }
    );
    if (!user) throw ApiError.notFound("User not found.");

    if (role === USER_ROLES.OPERATOR) {
      const existingDoctor = await DoctorProfile.findOne({ userId: user._id });
      if (!existingDoctor) {
        await DoctorProfile.create({
          userId: user._id,
          doctorName: user.name,
          registrationNumber: `BMDC-ADM-${user._id.toString().slice(-6).toUpperCase()}`,
          verificationStatus: VERIFICATION_STATUS.PENDING,
          isVerified: false,
        });
      }
    }

    return user;
  },

  async toggleUserSuspension(targetUserId: string, actorId: string, isSuspended: boolean) {
    if (targetUserId === actorId && isSuspended) {
      throw ApiError.badRequest("Admins cannot suspend their own account.");
    }
    const user = await User.findByIdAndUpdate(
      targetUserId,
      { $set: { isSuspended } },
      { new: true }
    );
    if (!user) throw ApiError.notFound("User not found.");
    return user;
  },

  async listTransactions(status?: string, search?: string) {
    const filter: Record<string, unknown> = status && status !== "all" ? { status } : {};
    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), "i");
      filter.$or = [
        { transactionId: regex },
        { bookingReference: regex },
        { stripeSessionId: regex },
      ];
    }
    return Payment.find(filter)
      .populate("patientId", "name email")
      .populate("doctorId", "doctorName departmentName clinicAffiliation")
      .populate("appointmentId", "bookingReference date startTime endTime status mode")
      .sort({ createdAt: -1 })
      .lean();
  },

  async listTickets() {
    return SupportTicket.find().sort({ createdAt: -1 }).lean();
  },

  async updateTicketStatus(ticketId: string, status: TicketStatus) {
    const ticket = await SupportTicket.findByIdAndUpdate(
      ticketId,
      { $set: { status } },
      { new: true }
    );
    if (!ticket) throw ApiError.notFound("Support ticket not found.");
    return ticket;
  },
};
