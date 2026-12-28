import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { uploadImageMiddleware } from "../../middlewares/upload.middleware.js";
import * as uploadController from "./upload.controller.js";

const router = Router();

router.post(
  "/avatar",
  verifyToken,
  uploadImageMiddleware.single("image"),
  uploadController.uploadAvatar
);

router.post(
  "/image",
  verifyToken,
  uploadImageMiddleware.single("image"),
  uploadController.uploadAvatar
);

export default router;
