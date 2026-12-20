import { Router } from "express";
import { optionalAuth, verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import { createDepartmentSchema, updateDepartmentSchema } from "./department.validation.js";
import * as departmentController from "./department.controller.js";

const router = Router();

router.get("/", optionalAuth, departmentController.listDepartments);
router.post(
  "/",
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validateBody(createDepartmentSchema),
  departmentController.createDepartment
);
router.patch(
  "/:id",
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  validateBody(updateDepartmentSchema),
  departmentController.updateDepartment
);
router.delete(
  "/:id",
  verifyToken,
  requireRole(USER_ROLES.ADMIN),
  departmentController.deleteDepartment
);

export default router;
