import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { AUTH_COOKIE_NAME, authCookieOptions } from "../../utils/jwt.js";
import { authService } from "./auth.service.js";

export const register = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.register(req.body);
  res.cookie(AUTH_COOKIE_NAME, result.token, authCookieOptions);
  return sendResponse(res, {
    statusCode: 201,
    message:
      req.body.role === "operator"
        ? "Doctor account registered successfully. Verification is pending admin review."
        : "Account registered successfully.",
    data: result,
  });
});

export const login = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.login(req.body);
  res.cookie(AUTH_COOKIE_NAME, result.token, authCookieOptions);
  return sendResponse(res, {
    message: "Signed in successfully.",
    data: result,
  });
});

export const googleLogin = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.googleLogin(req.body);
  res.cookie(AUTH_COOKIE_NAME, result.token, authCookieOptions);
  return sendResponse(res, {
    message: "Signed in with Google successfully.",
    data: result,
  });
});

export const logout = asyncHandler(async (_req: Request, res: Response) => {
  res.clearCookie(AUTH_COOKIE_NAME, { ...authCookieOptions, maxAge: 0 });
  return sendResponse(res, { message: "Logged out successfully." });
});

export const getMe = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.getCurrentUser(req.user!.id);
  return sendResponse(res, { data: { user } });
});
