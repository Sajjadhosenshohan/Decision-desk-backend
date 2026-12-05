import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { planServices } from "./plan.service";

const listPlans = catchAsync(async (_req: Request, res: Response) => {
  const result = await planServices.listPlans();
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Plans retrieved successfully", data: result });
});

const createPlan = catchAsync(async (req: Request, res: Response) => {
  const result = await planServices.createPlan(req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.CREATED, message: "Plan created successfully", data: result });
});

const updatePlan = catchAsync(async (req: Request, res: Response) => {
  const result = await planServices.updatePlan(req.params.id, req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Plan updated successfully", data: result });
});

const setFeature = catchAsync(async (req: Request, res: Response) => {
  const result = await planServices.setFeature(req.params.id, req.params.key, req.body.enabled);
  sendResponse(res, {
    success: true,
    statusCode: httpStatus.OK,
    message: req.body.enabled ? "Feature enabled for plan" : "Feature disabled for plan",
    data: result,
  });
});

export const planControllers = { listPlans, createPlan, updatePlan, setFeature };
