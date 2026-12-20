import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { slotService } from "./slot.service.js";
import type { ConsultationMode } from "../../types/enums.js";

export const listSlots = asyncHandler(async (req: Request, res: Response) => {
  const slots = await slotService.listPublicSlots({
    doctorId: typeof req.query.doctorId === "string" ? req.query.doctorId : undefined,
    date: typeof req.query.date === "string" ? req.query.date : undefined,
    mode:
      req.query.mode === "In-Person" || req.query.mode === "Online"
        ? (req.query.mode as ConsultationMode)
        : undefined,
  });
  return sendResponse(res, { data: slots });
});

export const listMySlots = asyncHandler(async (req: Request, res: Response) => {
  const slots = await slotService.listMySlots(req.user!.id);
  return sendResponse(res, { data: slots });
});

export const createSlot = asyncHandler(async (req: Request, res: Response) => {
  const slot = await slotService.createSlot(req.user!, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: "Consultation slot created successfully.",
    data: slot,
  });
});

export const updateSlot = asyncHandler(async (req: Request, res: Response) => {
  const slot = await slotService.updateSlot(req.user!.id, String(req.params.id), req.body);
  return sendResponse(res, {
    message: "Consultation slot updated successfully.",
    data: slot,
  });
});

export const deleteSlot = asyncHandler(async (req: Request, res: Response) => {
  await slotService.deleteSlot(req.user!.id, String(req.params.id));
  return sendResponse(res, { message: "Consultation slot removed successfully." });
});
