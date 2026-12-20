import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { paymentService } from "./payment.service.js";

export const initPayment = asyncHandler(async (req: Request, res: Response) => {
  const result = await paymentService.initPayment(req.user!.id, req.body.appointmentId);
  return sendResponse(res, {
    statusCode: 201,
    message: result.gatewayUrl
      ? "Payment session initialized."
      : result.message || "Payment initialized.",
    data: result,
  });
});

export const handleSuccess = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.method === "POST" ? req.body : req.query;
  const result = await paymentService.handleSuccessCallback(payload as Record<string, unknown>);
  res.redirect(303, result.redirectUrl);
});

export const handleFail = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.method === "POST" ? req.body : req.query;
  const redirectUrl = await paymentService.handleFailCallback(payload as Record<string, unknown>);
  res.redirect(303, redirectUrl);
});

export const handleCancel = asyncHandler(async (req: Request, res: Response) => {
  const payload = req.method === "POST" ? req.body : req.query;
  const redirectUrl = await paymentService.handleCancelCallback(payload as Record<string, unknown>);
  res.redirect(303, redirectUrl);
});

export const handleIpn = asyncHandler(async (req: Request, res: Response) => {
  await paymentService.handleSuccessCallback((req.body || {}) as Record<string, unknown>);
  return sendResponse(res, { message: "IPN received." });
});

export const listMyPayments = asyncHandler(async (req: Request, res: Response) => {
  const payments = await paymentService.listMyPayments(req.user!.id);
  return sendResponse(res, { data: payments });
});
