import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { wishlistService } from "./wishlist.service.js";

export const listWishlist = asyncHandler(async (req: Request, res: Response) => {
  const items = await wishlistService.list(req.user!.id);
  return sendResponse(res, { data: items });
});

export const toggleWishlist = asyncHandler(async (req: Request, res: Response) => {
  const result = await wishlistService.toggle(req.user!.id, String(req.params.doctorId));
  return sendResponse(res, {
    message: result.saved
      ? "Specialist added to your saved list."
      : "Specialist removed from your saved list.",
    data: result,
  });
});
