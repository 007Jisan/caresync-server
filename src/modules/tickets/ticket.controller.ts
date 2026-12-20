import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { ticketService } from "./ticket.service.js";

export const createTicket = asyncHandler(async (req: Request, res: Response) => {
  const ticket = await ticketService.create(req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: "Support ticket submitted successfully. Our care team will respond shortly.",
    data: ticket,
  });
});
