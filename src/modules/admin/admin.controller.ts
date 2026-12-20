import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { adminService } from "./admin.service.js";

export const getOverview = asyncHandler(async (_req: Request, res: Response) => {
  const data = await adminService.getOverviewAnalytics();
  return sendResponse(res, { data });
});

export const listDoctors = asyncHandler(async (req: Request, res: Response) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const doctors = await adminService.listDoctors(status);
  return sendResponse(res, { data: doctors });
});

export const verifyDoctor = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await adminService.verifyDoctor(String(req.params.id), req.body);
  return sendResponse(res, {
    message: "Doctor verification status updated.",
    data: doctor,
  });
});

export const toggleDoctorStatus = asyncHandler(async (req: Request, res: Response) => {
  const result = await adminService.toggleDoctorAccountStatus(
    String(req.params.id),
    req.body.isSuspended
  );
  return sendResponse(res, {
    message: req.body.isSuspended
      ? "Doctor account suspended."
      : "Doctor account reactivated.",
    data: result,
  });
});

export const listUsers = asyncHandler(async (req: Request, res: Response) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const result = await adminService.listUsers(page, limit);
  return sendResponse(res, { data: result.users, meta: result.meta });
});

export const updateUserRole = asyncHandler(async (req: Request, res: Response) => {
  const user = await adminService.updateUserRole(
    String(req.params.id),
    req.user!.id,
    req.body.role
  );
  return sendResponse(res, {
    message: "User role updated successfully.",
    data: user,
  });
});

export const toggleUserSuspension = asyncHandler(async (req: Request, res: Response) => {
  const user = await adminService.toggleUserSuspension(
    String(req.params.id),
    req.user!.id,
    req.body.isSuspended
  );
  return sendResponse(res, {
    message: req.body.isSuspended ? "User suspended." : "User reactivated.",
    data: user,
  });
});

export const listTransactions = asyncHandler(async (req: Request, res: Response) => {
  const status = typeof req.query.status === "string" ? req.query.status : undefined;
  const transactions = await adminService.listTransactions(status);
  return sendResponse(res, { data: transactions });
});

export const listTickets = asyncHandler(async (_req: Request, res: Response) => {
  const tickets = await adminService.listTickets();
  return sendResponse(res, { data: tickets });
});

export const updateTicketStatus = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await adminService.updateTicketStatus(
    String(req.params.id),
    req.body.status
  );
  return sendResponse(res, {
    message: "Ticket status updated.",
    data: ticket,
  });
});
