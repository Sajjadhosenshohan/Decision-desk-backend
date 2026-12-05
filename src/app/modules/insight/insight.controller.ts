import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { getCtx } from "../../../shared/tenantCtx";
import { insightServices } from "./insight.service";

const getSummary = catchAsync(async (req: Request, res: Response) => {
  const result = await insightServices.getSummary(getCtx(req));
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Insights retrieved successfully", data: result });
});

export const insightControllers = { getSummary };
