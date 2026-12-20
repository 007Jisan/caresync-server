import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { userService } from "./user.service.js";

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.getProfile(req.user!.id);
  return sendResponse(res, { data: user });
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateProfile(req.user!.id, req.body);
  return sendResponse(res, {
    message: "Profile updated successfully.",
    data: user,
  });
});
