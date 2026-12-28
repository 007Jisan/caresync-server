/// <reference path="./types/express.d.ts" />
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { corsOptions } from "./config/cors.js";
import { env } from "./config/env.js";
import apiRouter from "./routes/index.js";
import { handleStripeWebhook } from "./modules/payments/payment.controller.js";
import { apiRateLimiter } from "./middlewares/rateLimiter.middleware.js";
import { notFoundHandler } from "./middlewares/notFound.middleware.js";
import { errorHandler } from "./middlewares/errorHandler.middleware.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(morgan(env.isProd ? "combined" : "dev"));
  app.use(cookieParser());

  // Stripe Webhook MUST receive the raw unparsed body BEFORE express.json() for signature verification
  app.post(
    "/api/payments/webhook",
    express.raw({ type: "application/json" }),
    handleStripeWebhook
  );

  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: true, limit: "2mb" }));

  app.get("/", (_req, res) => {
    res.json({
      name: "CareSync API",
      version: "1.0.0",
      status: "online",
      docs: "/api/health",
    });
  });

  app.use("/api", apiRateLimiter, apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
