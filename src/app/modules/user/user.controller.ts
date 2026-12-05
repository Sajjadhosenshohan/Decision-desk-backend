import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { getCtx } from "../../../shared/tenantCtx";
import { userServices } from "./user.service";
import { ListUsersQuery } from "./user.validation";

const listUsers = catchAsync(async (req: Request, res: Response) => {
  const { users, meta } = await userServices.listUsers(getCtx(req), req.query as ListUsersQuery);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Users retrieved successfully", meta, data: users });
});

const createUser = catchAsync(async (req: Request, res: Response) => {
  const result = await userServices.createUser(getCtx(req), req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.CREATED, message: "User created successfully", data: result });
});

const updateUser = catchAsync(async (req: Request, res: Response) => {
  const result = await userServices.updateUser(getCtx(req), req.params.id, req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "User updated successfully", data: result });
});

export const userControllers = { listUsers, createUser, updateUser };
