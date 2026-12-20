import type { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler.js";
import { sendResponse } from "../../utils/ApiResponse.js";
import { departmentService } from "./department.service.js";

export const listDepartments = asyncHandler(async (req: Request, res: Response) => {
  const includeInactive = req.query.includeInactive === "true" && req.user?.role === "admin";
  const departments = await departmentService.list(includeInactive);
  return sendResponse(res, { data: departments });
});

export const createDepartment = asyncHandler(async (req: Request, res: Response) => {
  const department = await departmentService.create(req.body);
  return sendResponse(res, {
    statusCode: 201,
    message: "Department created successfully.",
    data: department,
  });
});

export const updateDepartment = asyncHandler(async (req: Request, res: Response) => {
  const department = await departmentService.update(String(req.params.id), req.body);
  return sendResponse(res, {
    message: "Department updated successfully.",
    data: department,
  });
});

export const deleteDepartment = asyncHandler(async (req: Request, res: Response) => {
  await departmentService.remove(String(req.params.id));
  return sendResponse(res, { message: "Department deleted successfully." });
});
