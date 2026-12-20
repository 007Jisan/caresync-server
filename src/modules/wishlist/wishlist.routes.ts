import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import * as wishlistController from "./wishlist.controller.js";

const router = Router();

router.use(verifyToken, requireRole(USER_ROLES.USER));
router.get("/", wishlistController.listWishlist);
router.post("/:doctorId", wishlistController.toggleWishlist);

export default router;
