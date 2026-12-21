import Stripe from "stripe";
import { env } from "./env.js";

export const stripeConfig = {
  secretKey: env.STRIPE_SECRET_KEY,
  webhookSecret: env.STRIPE_WEBHOOK_SECRET,
  currency: env.STRIPE_CURRENCY || "bdt",
  isConfigured: Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_SECRET_KEY.startsWith("sk_")),
  isWebhookConfigured: Boolean(
    env.STRIPE_WEBHOOK_SECRET && env.STRIPE_WEBHOOK_SECRET.startsWith("whsec_")
  ),
} as const;

let stripeInstance: Stripe | null = null;

export function getStripeClient(): Stripe | null {
  if (!stripeConfig.isConfigured) return null;
  if (!stripeInstance) {
    stripeInstance = new Stripe(stripeConfig.secretKey);
  }
  return stripeInstance;
}
