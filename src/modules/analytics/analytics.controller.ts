import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { analyticsService } from "./analytics.service.js";

export const getOperatorAnalytics = asyncHandler(async (req: Request, res: Response) => {
  const doctorId = typeof req.query.doctorId === "string" ? req.query.doctorId : undefined;
  const analytics = await analyticsService.getOperatorAnalytics(req.user!, doctorId);
  return sendResponse(res, { data: analytics });
});
