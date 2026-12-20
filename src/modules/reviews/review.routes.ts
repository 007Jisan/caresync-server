import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import { createReviewSchema } from "./review.validation.js";
import * as reviewController from "./review.controller.js";

const router = Router();

router.get("/testimonials", reviewController.listTestimonials);
router.get("/doctor/:doctorId", reviewController.listByDoctor);
router.post(
  "/",
  verifyToken,
  requireRole(USER_ROLES.USER),
  validateBody(createReviewSchema),
  reviewController.createReview
);

export default router;
