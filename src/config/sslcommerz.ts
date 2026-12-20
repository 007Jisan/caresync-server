import { env } from "./env.js";

const SANDBOX_BASE = "https://sandbox.sslcommerz.com";
const LIVE_BASE = "https://securepay.sslcommerz.com";

export const sslcommerzConfig = {
  storeId: env.SSLCOMMERZ_STORE_ID,
  storePassword: env.SSLCOMMERZ_STORE_PASSWORD,
  isLive: env.SSLCOMMERZ_IS_LIVE,
  initUrl: `${env.SSLCOMMERZ_IS_LIVE ? LIVE_BASE : SANDBOX_BASE}/gwprocess/v4/api.php`,
  validationUrl: `${env.SSLCOMMERZ_IS_LIVE ? LIVE_BASE : SANDBOX_BASE}/validator/api/validationserverAPI.php`,
  successUrl: `${env.SERVER_URL}/api/payments/success`,
  failUrl: `${env.SERVER_URL}/api/payments/fail`,
  cancelUrl: `${env.SERVER_URL}/api/payments/cancel`,
  ipnUrl: `${env.SERVER_URL}/api/payments/ipn`,
  currency: "BDT",
  isConfigured: Boolean(env.SSLCOMMERZ_STORE_ID && env.SSLCOMMERZ_STORE_PASSWORD),
} as const;
