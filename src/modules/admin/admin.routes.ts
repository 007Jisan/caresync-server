import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import {
  toggleSuspendSchema,
  updateUserRoleSchema,
  verifyDoctorSchema,
} from "./admin.validation.js";
import { updateTicketStatusSchema } from "../tickets/ticket.validation.js";
import * as adminController from "./admin.controller.js";

const router = Router();

// Challenge 3: All /api/admin/* routes protected by JWT + Admin role middleware
router.use(verifyToken, requireRole(USER_ROLES.ADMIN));

router.get("/overview", adminController.getOverview);
router.get("/doctors", adminController.listDoctors);
router.patch(
  "/doctors/:id/verify",
  validateBody(verifyDoctorSchema),
  adminController.verifyDoctor
);
router.patch(
  "/doctors/:id/status",
  validateBody(toggleSuspendSchema),
  adminController.toggleDoctorStatus
);
router.delete("/doctors/:id", adminController.deleteDoctorListing);
router.get("/users", adminController.listUsers);
router.patch(
  "/users/:id/role",
  validateBody(updateUserRoleSchema),
  adminController.updateUserRole
);
router.patch(
  "/users/:id/status",
  validateBody(toggleSuspendSchema),
  adminController.toggleUserSuspension
);
router.get("/transactions", adminController.listTransactions);
router.get("/tickets", adminController.listTickets);
router.patch(
  "/tickets/:id/status",
  validateBody(updateTicketStatusSchema),
  adminController.updateTicketStatus
);

export default router;
