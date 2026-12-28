import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { UserRole } from "../types/enums.js";

export interface JwtTokenPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  doctorProfileId?: string;
  doctorName?: string;
  clinicAffiliation?: string;
}

export const AUTH_COOKIE_NAME = "caresync_token";

export function signAccessToken(payload: JwtTokenPayload): string {
  if (env.isProd && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16)) {
    throw new Error("JWT_SECRET must be set (min 16 chars) in production.");
  }
  const options: SignOptions = {
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
  };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyAccessToken(token: string): JwtTokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as JwtTokenPayload;
}

export const authCookieOptions = {
  httpOnly: true,
  secure: env.isProd,
  sameSite: (env.isProd ? "none" : "lax") as "none" | "lax",
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/",
};
