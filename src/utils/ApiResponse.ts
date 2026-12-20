import type { Response } from "express";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export function sendResponse<T>(
  res: Response,
  options: {
    statusCode?: number;
    message?: string;
    data?: T;
    meta?: PaginationMeta;
  }
) {
  const { statusCode = 200, message = "Success", data, meta } = options;
  return res.status(statusCode).json({
    success: true,
    message,
    ...(data !== undefined ? { data } : {}),
    ...(meta !== undefined ? { meta } : {}),
  });
}
