import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import {
  cancelAppointmentSchema,
  createAppointmentSchema,
  prescriptionSchema,
  updateAppointmentStatusSchema,
} from "./appointment.validation.js";
import * as appointmentController from "./appointment.controller.js";

const router = Router();

// Challenge 3: All appointment routes are protected by JWT middleware
router.use(verifyToken);

router.get("/", appointmentController.listAppointments);
router.post(
  "/",
  requireRole(USER_ROLES.USER),
  validateBody(createAppointmentSchema),
  appointmentController.createAppointment
);
router.get("/:id", appointmentController.getAppointmentById);
router.get("/:id/invoice", appointmentController.downloadInvoice);
router.patch(
  "/:id/cancel",
  requireRole(USER_ROLES.USER, USER_ROLES.ADMIN),
  validateBody(cancelAppointmentSchema),
  appointmentController.cancelAppointment
);
router.patch(
  "/:id/status",
  requireRole(USER_ROLES.OPERATOR),
  validateBody(updateAppointmentStatusSchema),
  appointmentController.updateAppointmentStatus
);
router.post(
  "/:id/prescription",
  requireRole(USER_ROLES.OPERATOR),
  validateBody(prescriptionSchema),
  appointmentController.issuePrescription
);

export default router;
