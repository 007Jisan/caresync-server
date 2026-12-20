import { Router } from "express";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { authRateLimiter } from "../../middlewares/rateLimiter.middleware.js";
import { googleLoginSchema, loginSchema, registerSchema } from "./auth.validation.js";
import * as authController from "./auth.controller.js";

const router = Router();

router.post("/register", authRateLimiter, validateBody(registerSchema), authController.register);
router.post("/login", authRateLimiter, validateBody(loginSchema), authController.login);
router.post("/google", authRateLimiter, validateBody(googleLoginSchema), authController.googleLogin);
router.post("/logout", authController.logout);
router.get("/me", verifyToken, authController.getMe);

export default router;
