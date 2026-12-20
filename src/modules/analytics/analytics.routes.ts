import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import * as analyticsController from "./analytics.controller.js";

const router = Router();

// Challenge 1 & 3: MongoDB Aggregation Pipeline protected by JWT & Role middleware
router.get(
  "/operator",
  verifyToken,
  requireRole(USER_ROLES.OPERATOR, USER_ROLES.ADMIN),
  analyticsController.getOperatorAnalytics
);

export default router;
