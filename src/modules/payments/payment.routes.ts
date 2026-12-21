import { Router } from "express";
import { verifyToken } from "../../middlewares/auth.middleware.js";
import { requireRole } from "../../middlewares/role.middleware.js";
import { validateBody } from "../../middlewares/validate.middleware.js";
import { USER_ROLES } from "../../types/enums.js";
import { initPaymentSchema } from "./payment.validation.js";
import * as paymentController from "./payment.controller.js";

const router = Router();

// Protected Stripe Checkout creation (server determines price from DB, owner-only Patient)
router.post(
  "/create-checkout-session",
  verifyToken,
  requireRole(USER_ROLES.USER),
  validateBody(initPaymentSchema),
  paymentController.createCheckoutSession
);

router.post(
  "/init",
  verifyToken,
  requireRole(USER_ROLES.USER),
  validateBody(initPaymentSchema),
  paymentController.initPayment
);

// Read-only session verification lookup for /payment/success UI (never mutates DB!)
router.get(
  "/session/:sessionId",
  verifyToken,
  paymentController.getPaymentBySessionId
);

router.get(
  "/my",
  verifyToken,
  requireRole(USER_ROLES.USER),
  paymentController.listMyPayments
);

// SSLCommerz gateway redirects / IPN callbacks
router.post("/success", paymentController.handleSuccess);
router.get("/success", paymentController.handleSuccess);
router.post("/fail", paymentController.handleFail);
router.get("/fail", paymentController.handleFail);
router.post("/cancel", paymentController.handleCancel);
router.get("/cancel", paymentController.handleCancel);
router.post("/ipn", paymentController.handleIpn);

export default router;
