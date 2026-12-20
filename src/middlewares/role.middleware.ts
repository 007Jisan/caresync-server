import type { NextFunction, Request, Response } from "express";
import type { UserRole } from "../types/enums.js";
import { ApiError } from "../utils/ApiError.js";

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(ApiError.unauthorized("Authentication required."));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(
        ApiError.forbidden(
          `Access forbidden. Required role: ${allowedRoles.join(" or ")}.`
        )
      );
      return;
    }
    next();
  };
}
