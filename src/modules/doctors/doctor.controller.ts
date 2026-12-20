import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { doctorService } from "./doctor.service.js";

export const searchDoctors = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorService.searchDoctors(req.query);
  return sendResponse(res, {
    data: {
      doctors: result.doctors,
      locations: result.locations,
    },
    meta: result.meta,
  });
});

export const getFeaturedDoctors = asyncHandler(async (req: Request, res: Response) => {
  const limit = Math.min(12, Math.max(1, Number(req.query.limit) || 6));
  const doctors = await doctorService.getFeatured(limit);
  return sendResponse(res, { data: doctors });
});

export const getDoctorById = asyncHandler(async (req: Request, res: Response) => {
  const result = await doctorService.getById(String(req.params.id));
  return sendResponse(res, { data: result });
});

export const getMyDoctorProfile = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.getMyDoctorProfile(req.user!.id);
  return sendResponse(res, { data: doctor });
});

export const updateMyDoctorProfile = asyncHandler(async (req: Request, res: Response) => {
  const doctor = await doctorService.updateMyDoctorProfile(req.user!.id, req.body);
  return sendResponse(res, {
    message: "Specialist profile updated successfully.",
    data: doctor,
  });
});
