import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { ApiError } from "../../utils/ApiError.js";
import { uploadImageToImgBB } from "../../utils/imgbb.js";

export const uploadAvatar = asyncHandler(async (req: Request, res: Response) => {
  if (!req.file) {
    throw ApiError.badRequest("Please attach an image file under the 'image' field.");
  }

  const imageUrl = await uploadImageToImgBB(req.file.buffer, req.file.originalname);
  return sendResponse(res, {
    statusCode: 201,
    message: "Image uploaded successfully.",
    data: { url: imageUrl },
  });
});
