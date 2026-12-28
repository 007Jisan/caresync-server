import type { CorsOptions } from "cors";
import { env } from "./env.js";

const allowedOrigins = new Set<string>([
  env.CLIENT_URL,
  "https://caresync-client-nine.vercel.app",
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  ...env.ALLOWED_ORIGINS,
]);

export const corsOptions: CorsOptions = {
  origin(origin, callback) {
    // Allow server-to-server requests, curl, and payment gateway callbacks (no Origin header)
    if (!origin) return callback(null, true);
    const normalized = origin.replace(/\/+$/, "");
    if (allowedOrigins.has(normalized)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} is not allowed by CORS policy.`));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
