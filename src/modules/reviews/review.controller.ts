import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { reviewService } from "./review.service.js";

export const listByDoctor = asyncHandler(async (req: Request, res: Response) => {
  const reviews = await reviewService.listByDoctor(String(req.params.doctorId));
  return sendResponse(res, { data: reviews });
});

export const listTestimonials = asyncHandler(async (_req: Request, res: Response) => {
  const testimonials = await reviewService.listTestimonials();
  return sendResponse(res, { data: testimonials });
});

export const createReview = asyncHandler(async (req: Request, res: Response) => {
  const review = await reviewService.create(req.user!.id, req.user!.name, req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: "Thank you for your feedback! Review submitted.",
    data: review,
  });
});
