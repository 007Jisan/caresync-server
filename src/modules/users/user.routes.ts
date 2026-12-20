import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { updateProfileSchema } from "./user.validation.js";
import * as userController from "./user.controller.js";

const router = Router();

router.use(verifyToken);
router.get("/profile", userController.getProfile);
router.patch("/profile", validateBody(updateProfileSchema), userController.updateProfile);

export default router;
