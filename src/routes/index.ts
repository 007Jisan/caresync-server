import { Router } from "express";
import authRoutes from "../modules/auth/auth.routes.js";
import userRoutes from "../modules/users/user.routes.js";
import departmentRoutes from "../modules/departments/department.routes.js";
import doctorRoutes from "../modules/doctors/doctor.routes.js";
import slotRoutes from "../modules/slots/slot.routes.js";
import appointmentRoutes from "../modules/appointments/appointment.routes.js";
import paymentRoutes from "../modules/payments/payment.routes.js";
import analyticsRoutes from "../modules/analytics/analytics.routes.js";
import reviewRoutes from "../modules/reviews/review.routes.js";
import wishlistRoutes from "../modules/wishlist/wishlist.routes.js";
import ticketRoutes from "../modules/tickets/ticket.routes.js";
import uploadRoutes from "../modules/uploads/upload.routes.js";
import adminRoutes from "../modules/admin/admin.routes.js";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({
    success: true,
    message: "CareSync API is running smoothly.",
    timestamp: new Date().toISOString(),
    envConfigured: {
      mongo: Boolean(process.env.MONGODB_URI),
      jwt: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16),
      stripe: Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_SECRET_KEY.startsWith("sk_")),
      imgbb: Boolean(process.env.IMGBB_API_KEY),
    },
  });
});

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/departments", departmentRoutes);
router.use("/doctors", doctorRoutes);
router.use("/slots", slotRoutes);
router.use("/appointments", appointmentRoutes);
router.use("/payments", paymentRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/reviews", reviewRoutes);
router.use("/wishlist", wishlistRoutes);
router.use("/tickets", ticketRoutes);
router.use("/upload", uploadRoutes);
router.use("/admin", adminRoutes);

export default router;
