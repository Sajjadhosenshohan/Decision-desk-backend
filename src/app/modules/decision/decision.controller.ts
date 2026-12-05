import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { getCtx } from "../../../shared/tenantCtx";
import { decisionServices } from "./decision.service";
import { ListDecisionsQuery } from "./decision.validation";

const createDecision = catchAsync(async (req: Request, res: Response) => {
  const result = await decisionServices.createDecision(getCtx(req), req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.CREATED, message: "Decision created successfully", data: result });
});

const listDecisions = catchAsync(async (req: Request, res: Response) => {
  const { decisions, meta } = await decisionServices.listDecisions(getCtx(req), req.query as ListDecisionsQuery);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Decisions retrieved successfully", meta, data: decisions });
});

const getDecision = catchAsync(async (req: Request, res: Response) => {
  const result = await decisionServices.getDecisionOrThrow(getCtx(req), req.params.id);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Decision retrieved successfully", data: result });
});

const updateDecision = catchAsync(async (req: Request, res: Response) => {
  const result = await decisionServices.updateDecision(getCtx(req), req.params.id, req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Decision updated successfully", data: result });
});

const setStatus = catchAsync(async (req: Request, res: Response) => {
  const result = await decisionServices.setStatus(getCtx(req), req.params.id, req.body.status);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Decision status updated successfully", data: result });
});

const deleteDecision = catchAsync(async (req: Request, res: Response) => {
  await decisionServices.deleteDecision(getCtx(req), req.params.id);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Decision deleted successfully" });
});

export const decisionControllers = { createDecision, listDecisions, getDecision, updateDecision, setStatus, deleteDecision };
