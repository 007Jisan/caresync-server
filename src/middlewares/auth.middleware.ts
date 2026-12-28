/// <reference path="../types/express.d.ts" />
import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError.js";
import { AUTH_COOKIE_NAME, verifyAccessToken } from "../utils/jwt.js";
import { User } from "../modules/users/user.model.js";
import { DoctorProfile } from "../modules/doctors/doctor.model.js";
import { USER_ROLES } from "../types/enums.js";

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof cookieToken === "string" && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export async function verifyToken(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) {
      throw ApiError.unauthorized("Access denied. No authentication token provided.");
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub).select("name email role isSuspended");

    if (!user) {
      throw ApiError.unauthorized("Invalid session. User account no longer exists.");
    }
    if (user.isSuspended) {
      throw ApiError.forbidden("Your account has been suspended. Please contact support.");
    }

    let doctorProfileId = decoded.doctorProfileId;
    let doctorName = decoded.doctorName;
    let clinicAffiliation = decoded.clinicAffiliation;

    if (user.role === USER_ROLES.OPERATOR && !doctorProfileId) {
      const doctor = await DoctorProfile.findOne({ userId: user._id }).select(
        "_id doctorName clinicAffiliation"
      );
      if (doctor) {
        doctorProfileId = doctor._id.toString();
        doctorName = doctor.doctorName;
        clinicAffiliation = doctor.clinicAffiliation;
      }
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      name: user.name,
      role: user.role,
      doctorProfileId,
      doctorName,
      clinicAffiliation,
    };

    next();
  } catch (err) {
    if (err instanceof ApiError) {
      next(err);
      return;
    }
    next(ApiError.unauthorized("Invalid or expired authentication token."));
  }
}

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractToken(req);
  if (!token) return next();
  try {
    const decoded = verifyAccessToken(token);
    req.user = {
      id: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
      doctorProfileId: decoded.doctorProfileId,
      doctorName: decoded.doctorName,
      clinicAffiliation: decoded.clinicAffiliation,
    };
  } catch {
    // Ignore invalid optional token
  }
  next();
}
