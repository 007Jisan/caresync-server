import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody, validateQuery } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import {
  createSlotSchema,
  listSlotsQuerySchema,
  updateSlotSchema,
} from "./slot.validation.js";
import * as slotController from "./slot.controller.js";

const router = Router();

// Public available slots listing for booking widget
router.get("/", validateQuery(listSlotsQuerySchema), slotController.listSlots);

// Challenge 3: Protected operator slot management routes
router.get("/my", verifyToken, requireRole(USER_ROLES.OPERATOR), slotController.listMySlots);
router.post(
  "/",
  verifyToken,
  requireRole(USER_ROLES.OPERATOR),
  validateBody(createSlotSchema),
  slotController.createSlot
);
router.patch(
  "/:id",
  verifyToken,
  requireRole(USER_ROLES.OPERATOR),
  validateBody(updateSlotSchema),
  slotController.updateSlot
);
router.delete(
  "/:id",
  verifyToken,
  requireRole(USER_ROLES.OPERATOR),
  slotController.deleteSlot
);

export default router;
