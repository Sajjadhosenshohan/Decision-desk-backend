import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { authServices } from "./auth.service";

const login = catchAsync(async (req: Request, res: Response) => {
  const result = await authServices.login(req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Logged in successfully", data: result });
});

const getMe = catchAsync(async (req: Request, res: Response) => {
  sendResponse(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: "Profile retrieved successfully",
    data: authServices.getMe(req),
  });
});

export const authControllers = { login, getMe };
