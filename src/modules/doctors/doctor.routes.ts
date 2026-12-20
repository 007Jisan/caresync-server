import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody, validateQuery } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import { doctorQuerySchema, updateDoctorProfileSchema } from "./doctor.validation.js";
import * as doctorController from "./doctor.controller.js";

const router = Router();

router.get("/featured", doctorController.getFeaturedDoctors);
router.get(
  "/me/profile",
  verifyToken,
  requireRole(USER_ROLES.OPERATOR),
  doctorController.getMyDoctorProfile
);
router.patch(
  "/profile",
  verifyToken,
  requireRole(USER_ROLES.OPERATOR),
  validateBody(updateDoctorProfileSchema),
  doctorController.updateMyDoctorProfile
);
router.get("/", validateQuery(doctorQuerySchema), doctorController.searchDoctors);
router.get("/:id", doctorController.getDoctorById);

export default router;
