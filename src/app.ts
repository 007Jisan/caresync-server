/// <reference path="./types/express.d.ts" />
import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { corsOptions } from "./config/cors.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";
import apiRouter from "./routes/index.js";
import { handleStripeWebhook } from "./modules/payments/payment.controller.js";
import { apiRateLimiter } from "./middlewares/rateLimiter.middleware.js";
import { notFoundHandler } from "./middlewares/notFound.middleware.js";
import { errorHandler } from "./middlewares/errorHandler.middleware.js";

let dbConnectPromise: Promise<void> | null = null;

async function ensureDatabaseMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  // Always let health & root respond immediately without blocking on DB
  if (req.path === "/" || req.path === "/health") {
    next();
    return;
  }

  if (mongoose.connection.readyState === 1) {
    next();
    return;
  }

  try {
    if (!dbConnectPromise) {
      dbConnectPromise = connectDatabase().catch((err) => {
        dbConnectPromise = null;
        throw err;
      });
    }
    await dbConnectPromise;
    next();
  } catch (err) {
    console.error("[DB] Connection error:", err);
    res.status(503).json({
      success: false,
      message: "Database connection unavailable. Please verify MONGODB_URI and Atlas Network Access (0.0.0.0/0).",
    });
  }
}

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(morgan(env.isProd ? "combined" : "dev"));
  app.use(cookieParser());

  // Ensure DB is connected lazily on serverless cold starts
  app.use("/api", ensureDatabaseMiddleware);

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
      dbReady: mongoose.connection.readyState === 1,
    });
  });

  app.use("/api", apiRateLimiter, apiRouter);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
