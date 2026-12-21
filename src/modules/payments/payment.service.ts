import axios from "axios";
import type Stripe from "stripe";
import { Payment } from "./payment.model.js";
import { Appointment } from "../appointments/appointment.model.js";
import { Slot } from "../slots/slot.model.js";
import { User } from "../users/user.model.js";
import {
  APPOINTMENT_STATUS,
  PAYMENT_GATEWAY,
  PAYMENT_STATUS,
  SLOT_STATUS,
  USER_ROLES,
  type UserRole,
} from "../../types/enums.js";
import { ApiError } from "../../utils/ApiError.js";
import { generateTransactionId } from "../../utils/bookingRef.js";
import { sslcommerzConfig } from "../../config/sslcommerz.js";
import { getStripeClient, stripeConfig } from "../../config/stripe.js";
import { env } from "../../config/env.js";

/**
 * Atomically marks a verified payment as Paid and confirms the appointment slot.
 * NEVER call this from an unverified client redirect. Only call from a verified
 * Stripe webhook event or server-to-server SSLCommerz validator response.
 */
async function finalizeVerifiedAppointment(
  paymentId: string,
  validationId: string,
  rawPayload: Record<string, unknown>,
  stripePaymentIntentId?: string
) {
  const payment = await Payment.findById(paymentId);
  if (!payment) return null;

  // Idempotent guard: never process the same confirmed payment twice
  if (payment.status === PAYMENT_STATUS.PAID) {
    return payment;
  }

  payment.status = PAYMENT_STATUS.PAID;
  payment.validationId = validationId;
  if (stripePaymentIntentId) payment.stripePaymentIntentId = stripePaymentIntentId;
  payment.paidAt = new Date();
  payment.gatewayResponse = rawPayload;
  await payment.save();

  const appointment = await Appointment.findById(payment.appointmentId);
  if (appointment && appointment.status !== APPOINTMENT_STATUS.CONFIRMED) {
    // Re-check collision right before final confirmation (Challenge 2)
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
        "Verified payment received after slot was taken by another booking; flagged for admin refund review.";
      await appointment.save();
    }
  }

  return payment;
}

async function releaseFailedPaymentByFilter(
  filter: { transactionId?: string; stripeSessionId?: string },
  nextStatus: "Failed" | "Cancelled",
  rawPayload: Record<string, unknown>
) {
  const payment = await Payment.findOne(filter);
  if (!payment || payment.status === PAYMENT_STATUS.PAID) return payment;

  payment.status = nextStatus;
  payment.gatewayResponse = rawPayload;
  await payment.save();

  const appointment = await Appointment.findById(payment.appointmentId);
  if (appointment && appointment.status === APPOINTMENT_STATUS.PENDING) {
    appointment.paymentStatus =
      nextStatus === "Failed" ? PAYMENT_STATUS.FAILED : PAYMENT_STATUS.CANCELLED;
    await appointment.save();

    const slot = await Slot.findById(appointment.slotId);
    if (slot && slot.status === SLOT_STATUS.HELD) {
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
  }

  return payment;
}

async function validateBookingForCheckout(patientId: string, appointmentId: string) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw ApiError.notFound("Appointment not found.");
  }
  if (appointment.patientId.toString() !== patientId) {
    throw ApiError.forbidden("You can only pay for your own appointments.");
  }
  if (
    appointment.paymentStatus === PAYMENT_STATUS.PAID ||
    appointment.status === APPOINTMENT_STATUS.CONFIRMED ||
    appointment.status === APPOINTMENT_STATUS.COMPLETED
  ) {
    throw ApiError.conflict("This appointment has already been paid and confirmed.");
  }
  if (appointment.status === APPOINTMENT_STATUS.CANCELLED) {
    throw ApiError.badRequest("Cannot initiate payment for a cancelled appointment.");
  }

  // Verify authoritative fee from database slot (never trust client amount)
  const slot = await Slot.findById(appointment.slotId).select("consultationFee status");
  const authoritativeAmount = slot ? slot.consultationFee : appointment.feeAmount;
  if (authoritativeAmount <= 0) {
    throw ApiError.badRequest("Consultation fee must be greater than zero.");
  }

  // Double-booking / collision check before starting checkout (Challenge 2)
  const existingConfirmed = await Appointment.findOne({
    _id: { $ne: appointment._id },
    doctorId: appointment.doctorId,
    date: appointment.date,
    startTime: appointment.startTime,
    status: { $in: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.IN_PROGRESS] },
  });
  if (existingConfirmed) {
    throw ApiError.conflict(
      "This time slot was just confirmed by another patient. Please pick another slot."
    );
  }

  // Keep snapshot aligned with server-determined amount
  if (appointment.feeAmount !== authoritativeAmount) {
    appointment.feeAmount = authoritativeAmount;
    await appointment.save();
  }

  const patient = await User.findById(patientId).select("name email phone");
  return { appointment, patient, amount: authoritativeAmount };
}

export const paymentService = {
  /**
   * Primary Payment Flow: Real Stripe Checkout Session (Test Mode).
   * - Server computes authoritative fee from DB Slot / Appointment (never from client).
   * - Enforces owner check & blocks already paid/cancelled bookings.
   * - Strictly fails with 503 if STRIPE_SECRET_KEY is missing (NO demo fallback).
   */
  async createStripeCheckoutSession(patientId: string, appointmentId: string) {
    const stripe = getStripeClient();
    if (!stripe) {
      throw new ApiError(
        503,
        "Stripe is not configured on the server. Set a valid STRIPE_SECRET_KEY (sk_test_...) and STRIPE_WEBHOOK_SECRET (whsec_...) in caresync-server/.env."
      );
    }

    const { appointment, patient, amount } = await validateBookingForCheckout(
      patientId,
      appointmentId
    );

    const transactionId = generateTransactionId();
    const currency = stripeConfig.currency.toLowerCase();
    const unitAmount = Math.round(amount * 100);

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      customer_email: patient?.email || undefined,
      client_reference_id: appointment._id.toString(),
      line_items: [
        {
          price_data: {
            currency,
            unit_amount: unitAmount,
            product_data: {
              name: `CareSync Consultation — ${appointment.doctorName}`,
              description: `${appointment.departmentName} • ${appointment.date} (${appointment.startTime}–${appointment.endTime}) • ${appointment.mode} • Ref: ${appointment.bookingReference}`,
            },
          },
          quantity: 1,
        },
      ],
      metadata: {
        appointmentId: appointment._id.toString(),
        patientId: appointment.patientId.toString(),
        doctorId: appointment.doctorId.toString(),
        bookingReference: appointment.bookingReference,
        transactionId,
      },
      success_url: `${env.CLIENT_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${env.CLIENT_URL}/payment/cancel?ref=${encodeURIComponent(
        appointment.bookingReference
      )}&appointment_id=${encodeURIComponent(appointment._id.toString())}`,
    });

    if (!session.url) {
      throw ApiError.internal("Stripe did not return a Checkout URL.");
    }

    // Create unpaid payment record keyed by unique stripeSessionId (deduplication anchor)
    await Payment.findOneAndUpdate(
      { stripeSessionId: session.id },
      {
        $setOnInsert: {
          appointmentId: appointment._id,
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          bookingReference: appointment.bookingReference,
          transactionId,
          stripeSessionId: session.id,
          gateway: PAYMENT_GATEWAY.STRIPE,
          amount,
          currency: currency.toUpperCase(),
          status: PAYMENT_STATUS.UNPAID,
        },
      },
      { upsert: true, new: true }
    );

    return {
      gateway: PAYMENT_GATEWAY.STRIPE,
      sessionId: session.id,
      transactionId,
      bookingReference: appointment.bookingReference,
      gatewayUrl: session.url,
      url: session.url,
    };
  },

  /**
   * Verified Stripe Webhook Handler (ONLY trusted source to activate Paid/Confirmed).
   * - Validates signature via stripe.webhooks.constructEvent.
   * - Deduplicates strictly by stripeSessionId.
   * - Verifies paid status AND exact amount_total against DB record.
   */
  async handleStripeWebhook(rawBody: Buffer, signature: string | undefined) {
    const stripe = getStripeClient();
    if (!stripe || !stripeConfig.isWebhookConfigured) {
      throw new ApiError(
        503,
        "Stripe webhook secret is not configured. Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in caresync-server/.env."
      );
    }
    if (!signature) {
      throw ApiError.badRequest("Missing Stripe-Signature header.");
    }

    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, signature, stripeConfig.webhookSecret);
    } catch (err) {
      throw ApiError.badRequest(
        `Invalid Stripe webhook signature: ${err instanceof Error ? err.message : "verification failed"}`
      );
    }

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.payment_status !== "paid") {
        return { received: true, processed: false, reason: "payment_not_paid" };
      }

      const existing = await Payment.findOne({ stripeSessionId: session.id });
      const appointmentId = session.metadata?.appointmentId;
      if (!existing && !appointmentId) {
        return { received: true, processed: false, reason: "missing_booking_metadata" };
      }

      // Deduplicate: already Paid for this stripeSessionId -> no-op
      if (existing && existing.status === PAYMENT_STATUS.PAID) {
        return { received: true, processed: false, deduplicated: true };
      }

      const appointment = existing
        ? await Appointment.findById(existing.appointmentId)
        : await Appointment.findById(appointmentId);
      if (!appointment) {
        return { received: true, processed: false, reason: "appointment_not_found" };
      }

      // Verify exact server-side amount match before activating booking
      const expectedUnitAmount = Math.round(
        (existing ? existing.amount : appointment.feeAmount) * 100
      );
      if (
        typeof session.amount_total === "number" &&
        session.amount_total !== expectedUnitAmount
      ) {
        await releaseFailedPaymentByFilter(
          { stripeSessionId: session.id },
          "Failed",
          { reason: "amount_mismatch", expectedUnitAmount, received: session.amount_total }
        );
        return { received: true, processed: false, reason: "amount_mismatch" };
      }

      const paymentRecord =
        existing ||
        (await Payment.create({
          appointmentId: appointment._id,
          patientId: appointment.patientId,
          doctorId: appointment.doctorId,
          bookingReference: appointment.bookingReference,
          transactionId: session.metadata?.transactionId || generateTransactionId(),
          stripeSessionId: session.id,
          gateway: PAYMENT_GATEWAY.STRIPE,
          amount: appointment.feeAmount,
          currency: (session.currency || stripeConfig.currency).toUpperCase(),
          status: PAYMENT_STATUS.UNPAID,
        }));

      const paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id;

      await finalizeVerifiedAppointment(
        paymentRecord._id.toString(),
        paymentIntentId || session.id,
        {
          eventId: event.id,
          eventType: event.type,
          paymentStatus: session.payment_status,
          amountTotal: session.amount_total,
          currency: session.currency,
        },
        paymentIntentId
      );

      return { received: true, processed: true, stripeSessionId: session.id };
    }

    if (event.type === "checkout.session.expired") {
      const session = event.data.object as Stripe.Checkout.Session;
      await releaseFailedPaymentByFilter(
        { stripeSessionId: session.id },
        "Cancelled",
        { eventId: event.id, eventType: event.type }
      );
      return { received: true, processed: true, expired: true };
    }

    if (event.type === "checkout.session.async_payment_failed") {
      const session = event.data.object as Stripe.Checkout.Session;
      await releaseFailedPaymentByFilter(
        { stripeSessionId: session.id },
        "Failed",
        { eventId: event.id, eventType: event.type }
      );
      return { received: true, processed: true, failed: true };
    }

    return { received: true, ignored: event.type };
  },

  /**
   * Read-only lookup for Payment Success page — NEVER mutates DB or activates booking!
   */
  async getPaymentBySessionId(
    sessionId: string,
    user: { id: string; role: UserRole }
  ) {
    const payment = await Payment.findOne({ stripeSessionId: sessionId })
      .populate(
        "appointmentId",
        "bookingReference doctorName departmentName clinicAffiliation date startTime endTime mode status paymentStatus"
      )
      .lean();

    if (!payment) {
      throw ApiError.notFound("Payment session record not found.");
    }
    if (
      user.role !== USER_ROLES.ADMIN &&
      payment.patientId.toString() !== user.id
    ) {
      throw ApiError.forbidden("You do not have permission to view this payment record.");
    }

    return payment;
  },

  /**
   * Optional SSLCommerz Sandbox initialization (real credentials required — NO demo mode).
   */
  async initSslCommerzPayment(patientId: string, appointmentId: string) {
    if (!sslcommerzConfig.isConfigured) {
      throw new ApiError(
        503,
        "SSLCommerz sandbox keys are not configured. Set SSLCOMMERZ_STORE_ID and SSLCOMMERZ_STORE_PASSWORD in caresync-server/.env."
      );
    }

    const { appointment, patient, amount } = await validateBookingForCheckout(
      patientId,
      appointmentId
    );
    const transactionId = generateTransactionId();

    const payment = await Payment.create({
      appointmentId: appointment._id,
      patientId: appointment.patientId,
      doctorId: appointment.doctorId,
      bookingReference: appointment.bookingReference,
      transactionId,
      gateway: PAYMENT_GATEWAY.SSLCOMMERZ,
      amount,
      currency: sslcommerzConfig.currency,
      status: PAYMENT_STATUS.UNPAID,
    });

    const formPayload = new URLSearchParams({
      store_id: sslcommerzConfig.storeId,
      store_passwd: sslcommerzConfig.storePassword,
      total_amount: String(amount),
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
      gateway: PAYMENT_GATEWAY.SSLCOMMERZ,
      transactionId,
      bookingReference: appointment.bookingReference,
      gatewayUrl: response.data.GatewayPageURL as string,
      url: response.data.GatewayPageURL as string,
      paymentId: payment._id.toString(),
    };
  },

  /**
   * Gateway-routed initializer used by POST /api/payments/init.
   * Prefers Stripe when PAYMENT_PROVIDER=stripe (or configured), otherwise SSLCommerz.
   */
  async initPayment(patientId: string, appointmentId: string) {
    if (env.PAYMENT_PROVIDER === PAYMENT_GATEWAY.SSLCOMMERZ) {
      return this.initSslCommerzPayment(patientId, appointmentId);
    }
    return this.createStripeCheckoutSession(patientId, appointmentId);
  },

  /**
   * Strict SSLCommerz callback validation — NEVER confirms without validator API verification!
   */
  async handleSuccessCallback(payload: Record<string, unknown>) {
    const tranId = String(payload.tran_id || "");
    const valId = String(payload.val_id || "");
    if (!tranId || !valId) {
      return {
        ok: false,
        redirectUrl: `${env.CLIENT_URL}/payment/fail?reason=missing_verification_params`,
      };
    }

    if (!sslcommerzConfig.isConfigured) {
      return {
        ok: false,
        redirectUrl: `${env.CLIENT_URL}/payment/fail?reason=gateway_not_configured`,
      };
    }

    const payment = await Payment.findOne({ transactionId: tranId });
    if (!payment) {
      return {
        ok: false,
        redirectUrl: `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(tranId)}`,
      };
    }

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
        await releaseFailedPaymentByFilter(
          { transactionId: tranId },
          "Failed",
          valRes.data || payload
        );
        return {
          ok: false,
          redirectUrl: `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(
            tranId
          )}&reason=validation_failed`,
        };
      }

      await finalizeVerifiedAppointment(
        payment._id.toString(),
        valId,
        valRes.data || payload
      );

      return {
        ok: true,
        redirectUrl: `${env.CLIENT_URL}/payment/success?tran_id=${encodeURIComponent(
          tranId
        )}&ref=${encodeURIComponent(payment.bookingReference)}`,
      };
    } catch {
      return {
        ok: false,
        redirectUrl: `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(
          tranId
        )}&reason=validation_error`,
      };
    }
  },

  async handleFailCallback(payload: Record<string, unknown>) {
    const tranId = String(payload.tran_id || "");
    if (tranId) {
      await releaseFailedPaymentByFilter({ transactionId: tranId }, "Failed", payload);
    }
    return `${env.CLIENT_URL}/payment/fail?tran_id=${encodeURIComponent(tranId)}`;
  },

  async handleCancelCallback(payload: Record<string, unknown>) {
    const tranId = String(payload.tran_id || "");
    if (tranId) {
      await releaseFailedPaymentByFilter({ transactionId: tranId }, "Cancelled", payload);
    }
    return `${env.CLIENT_URL}/payment/cancel?tran_id=${encodeURIComponent(tranId)}`;
  },

  async listMyPayments(patientId: string) {
    return Payment.find({ patientId })
      .populate(
        "appointmentId",
        "bookingReference doctorName departmentName date startTime endTime mode status"
      )
      .sort({ createdAt: -1 })
      .lean();
  },
};
