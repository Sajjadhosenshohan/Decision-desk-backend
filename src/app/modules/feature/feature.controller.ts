import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { featureServices } from "./feature.service";

const listFeatures = catchAsync(async (_req: Request, res: Response) => {
  const result = await featureServices.listFeatures();
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Features retrieved successfully", data: result });
});

export const featureControllers = { listFeatures };
