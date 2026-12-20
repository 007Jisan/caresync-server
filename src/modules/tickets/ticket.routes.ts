import { Router } from "express";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { ticketRateLimiter } from "../../middlewares/rateLimiter.middleware.js";
import { createTicketSchema } from "./ticket.validation.js";
import * as ticketController from "./ticket.controller.js";

const router = Router();

router.post("/", ticketRateLimiter, validateBody(createTicketSchema), ticketController.createTicket);

export default router;
