import dotenv from "dotenv";

dotenv.config();

const parseNumber = (value: string | undefined, fallback: number): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

export const env = {
  PORT: parseNumber(process.env.PORT, 5000),
  NODE_ENV: process.env.NODE_ENV || "development",
  isProd: process.env.NODE_ENV === "production",
  CLIENT_URL: (process.env.CLIENT_URL || "http://localhost:3000").replace(/\/+$/, ""),
  SERVER_URL: (process.env.SERVER_URL || "http://localhost:5000").replace(/\/+$/, ""),
  ALLOWED_ORIGINS: (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
  MONGODB_URI: process.env.MONGODB_URI || "",
  JWT_SECRET: process.env.JWT_SECRET || "dev_only_caresync_secret_change_in_env",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID || "",
  SEED_ADMIN_NAME: process.env.SEED_ADMIN_NAME || "CareSync Admin",
  SEED_ADMIN_EMAIL: process.env.SEED_ADMIN_EMAIL || "admin@caresync.com",
  SEED_ADMIN_PASSWORD: process.env.SEED_ADMIN_PASSWORD || "",
  SSLCOMMERZ_STORE_ID: process.env.SSLCOMMERZ_STORE_ID || "",
  SSLCOMMERZ_STORE_PASSWORD: process.env.SSLCOMMERZ_STORE_PASSWORD || "",
  SSLCOMMERZ_IS_LIVE: process.env.SSLCOMMERZ_IS_LIVE === "true",
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY || "",
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET || "",
  STRIPE_CURRENCY: (process.env.STRIPE_CURRENCY || "bdt").toLowerCase(),
  PAYMENT_PROVIDER: (process.env.PAYMENT_PROVIDER || "stripe").toLowerCase(),
  IMGBB_API_KEY: process.env.IMGBB_API_KEY || "",
  APP_TIMEZONE: process.env.APP_TIMEZONE || "Asia/Dhaka",
  SLOT_HOLD_MINUTES: parseNumber(process.env.SLOT_HOLD_MINUTES, 10),
} as const;

if (env.isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
  throw new Error("JWT_SECRET must be set (min 16 chars) in production.");
}
