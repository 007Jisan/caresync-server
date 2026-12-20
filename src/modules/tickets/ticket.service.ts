import { SupportTicket } from "./ticket.model.js";
import { ApiError } from "../../utils/ApiError.js";
import type { TicketStatus } from "../../types/enums.js";

export const ticketService = {
  async create(payload: { name: string; email: string; subject: string; message: string }) {
    return SupportTicket.create(payload);
  },

  async list() {
    return SupportTicket.find().sort({ createdAt: -1 }).lean();
  },

  async updateStatus(id: string, status: TicketStatus) {
    const ticket = await SupportTicket.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true }
    );
    if (!ticket) throw ApiError.notFound("Support ticket not found.");
    return ticket;
  },
};
