import axios from "axios";
import { Payment } from "./payment.model.js";
import { Appointment } from "../appointments/appointment.model.js";
import { Slot } from "../slots/slot.model.js";
import { User } from "../users/user.model.js";
import {
  APPOINTMENT_STATUS,
  PAYMENT_GATEWAY,
  PAYMENT_STATUS,
  SLOT_STATUS,
} from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import { generateTransactionId } from "../../utils/bookingRef.js";
import { sslcommerzConfig } from "../../config/sslcommerz.js";
import { env } from "../../config/env.js";

async function confirmAppointmentPaid(
  transactionId: string,
  validationId: string,
  rawPayload: Record<string, unknown>
) {
  const payment = await Payment.findOne({ transactionId });
  if (!payment) return null;

  // Idempotent guard: already finalized
  if (payment.status === PAYMENT_STATUS.PAID) {
    return payment;
  }

  payment.status = PAYMENT_STATUS.PAID;
  payment.validationId = validationId;
  payment.paidAt = new Date();
  payment.gatewayResponse = rawPayload;
  await payment.save();

  const appointment = await Appointment.findById(payment.appointmentId);
  if (appointment && appointment.status !== APPOINTMENT_STATUS.CONFIRMED) {
    // Check collision right before final confirmation
    const collision = await Appointment.findOne({
      _id: { $ne: appointment._id },
      doctorId: appointment.doctorId,
      date: appointment.date,
      startTime: appointment.startTime,
      status: APPOINTMENT_STATUS.CONFIRMED,
    });
    if (!collision) {
      appointment.status = APPOINTMENT_STATUS.CONFIRMED;
      appointment.paymentStatus = PAYMENT_STATUS.PAID;
      await appointment.save();

      await Slot.findByIdAndUpdate(appointment.slotId, {
        $set: { status: SLOT_STATUS.BOOKED, heldUntil: null },
      });
    } else {
      appointment.paymentStatus = PAYMENT_STATUS.PAID;
      appointment.cancellationReason =
        "Payment received after slot was taken; flagged for admin refund review.";
      await appointment.save();
    }
  }

  return payment;
}

async function releaseFailedPayment(
  transactionId: string,
  nextStatus: "Failed" | "Cancelled",
  rawPayload: Record<string, unknown>
) {
  const payment = await Payment.findOne({ transactionId });
  if (!payment || payment.status === PAYMENT_STATUS.PAID) return payment;

  payment.status = nextStatus;
  payment.gatewayResponse = rawPayload;
  await payment.save();

  const appointment = await Appointment.findById(payment.appointmentId);
  if (appointment && appointment.status === APPOINTMENT_STATUS.PENDING) {
    appointment.paymentStatus = nextStatus === "Failed" ? PAYMENT_STATUS.FAILED : PAYMENT_STATUS.CANCELLED;
    await appointment.save();

    const slot = await Slot.findById(appointment.slotId);
    if (slot && slot.status === SLOT_STATUS.HELD) {
      slot.status = SLOT_STATUS.AVAILABLE;
      slot.heldUntil = null;
      await slot.save();
    }
  }

  return payment;
}

export const paymentService = {
  async initPayment(patientId: string, appointmentId: string) {
    const appointment = await Appointment.findById(appointmentId);
    if (!appointment) throw ApiError.notFound("Appointment not found.");
    if (appointment.patientId.toString() !== patientId) {
      throw ApiError.forbidden("You can only pay for your own appointments.");
    }
    if (appointment.paymentStatus === PAYMENT_STATUS.PAID) {
      throw ApiError.conflict("This appointment has already been paid.");
    }
    if (appointment.status === APPOINTMENT_STATUS.CANCELLED) {
      throw ApiError.badRequest("Cannot initiate payment for a cancelled appointment.");
    }

    // Re-check collision before sending user to gateway (Challenge 2)
    const existingConfirmed = await Appointment.findOne({
      _id: { $ne: appointment._id },
      doctorId: appointment.doctorId,
      date: appointment.date,
      startTime: appointment.startTime,
      status: APPOINTMENT_STATUS.CONFIRMED,
    });
    if (existingConfirmed) {
      throw ApiError.conflict("This slot was just confirmed by another patient.");
    }

    const patient = await User.findById(patientId).select("name email phone");
    const transactionId = generateTransactionId();

    const payment = await Payment.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      bookingReference: appointment.bookingReference,
      transactionId,
      gateway: PAYMENT_GATEWAY.SSLCOMMERZ,
      amount: appointment.feeAmount,
      currency: sslcommerzConfig.currency,
      status: PAYMENT_STATUS.UNPAID,
    });

    if (!sslcommerzConfig.isConfigured) {
      // Development fallback notice when sandbox store credentials are not yet supplied
      return {
        transactionId,
        bookingReference: appointment.bookingReference,
        gatewayUrl: null,
        sandboxConfigured: false,
        paymentId: payment._id.toString(),
        message:
          "SSLCommerz sandbox keys are not configured yet in caresync-server/.env. Configure SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD to redirect to the live sandbox gateway.",
      };
    }

    const formPayload = new URLSearchParams({
      store_id: sslcommerzConfig.storeId,
      store_passwd: sslcommerzConfig.storePassword,
      total_amount: String(appointment.feeAmount),
      currency: sslcommerzConfig.currency,
      tran_id: transactionId,
      success_url: sslcommerzConfig.successUrl,
      fail_url: sslcommerzConfig.failUrl,
      cancel_url: sslcommerzConfig.cancelUrl,
      ipn_url: sslcommerzConfig.ipnUrl,
      shipping_method: "NO",
      product_name: `Consultation - ${appointment.doctorName}`,
      product_category: "Healthcare Consultation",
      product_profile: "non-physical-goods",
      cus_name: patient?.name || "CareSync Patient",
      cus_email: patient?.email || "patient@caresync.com",
      cus_add1: "Dhaka, Bangladesh",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      cus_phone: patient?.phone || "01700000000",
      value_a: appointment._id.toString(),
      value_b: appointment.bookingReference,
    });

    const response = await axios.post(sslcommerzConfig.initUrl, formPayload, {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 20000,
    });

    if (response.data?.status !== "SUCCESS" || !response.data?.GatewayPageURL) {
      throw ApiError.internal(
        response.data?.failedreason || "Failed to initialize SSLCommerz payment session."
      );
    }

    return {
      transactionId,
      bookingReference: appointment.bookingReference,
      gatewayUrl: response.data.GatewayPageURL as string,
      sandboxConfigured: true,
      paymentId: payment._id.toString(),
    };
  },

  async handleSuccessCallback(payload: Record<string, unknown>) {
    const tranId = String(payload.tran_id || "");
    const valId = String(payload.val_id || "");
    if (!tranId) return { ok: false, redirectUrl: `${env.CLIENT_URL}/payment/fail?reason=missing_tran_id` };

    const payment = await Payment.findOne({ transactionId: tranId });
    if (!payment) {
      return { ok: false, redirectUrl: `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(tranId)}` };
    }

    // Server-to-server validation against SSLCommerz validator API when configured
    if (sslcommerzConfig.isConfigured && valId) {
      try {
        const validationUrl = `${sslcommerzConfig.validationUrl}?val_id=${encodeURIComponent(
          valId
        )}&store_id=${encodeURIComponent(
          sslcommerzConfig.storeId
        )}&store_passwd=${encodeURIComponent(sslcommerzConfig.storePassword)}&format=json`;
        const valRes = await axios.get(validationUrl, { timeout: 15000 });
        const status = String(valRes.data?.status || "");
        const paidAmount = Number(valRes.data?.amount || 0);

        const isValid =
          (status === "VALID" || status === "VALIDATED") &&
          Math.abs(paidAmount - payment.amount) < 1;

        if (!isValid) {
          await releaseFailedPayment(tranId, "Failed", valRes.data || payload);
          return {
            ok: false,
            redirectUrl: `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(tranId)}&reason=validation_failed`,
          };
        }

        await confirmAppointmentPaid(tranId, valId, valRes.data || payload);
      } catch {
        return {
          ok: false,
          redirectUrl: `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(tranId)}&reason=validation_error`,
        };
      }
    } else {
      await confirmAppointmentPaid(tranId, valId || "SANDBOX", payload);
    }

    return {
      ok: true,
      redirectUrl: `${env.CLIENT_URL}/payment/success?tran_id=${encodeURIComponent(
        tranId
      )}&ref=${encodeURIComponent(payment.bookingReference)}`,
    };
  },

  async handleFailCallback(payload: Record<string, unknown>) {
    const tranId = String(payload.tran_id || "");
    if (tranId) {
      await releaseFailedPayment(tranId, "Failed", payload);
    }
    return `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(tranId)}`;
  },

  async handleCancelCallback(payload: Record<string, unknown>) {
    const tranId = String(payload.tran_id || "");
    if (tranId) {
      await releaseFailedPayment(tranId, "Cancelled", payload);
    }
    return `${env.CLIENT_URL}/payment/cancel?tran_id=${encodeURIComponent(tranId)}`;
  },

  async listMyPayments(patientId: string) {
    return Payment.find({ patientId })
      .populate("appointmentId", "bookingReference doctorName departmentName date startTime endTime mode status")
      .sort({ createdAt: -1 })
      .lean();
  },
};
