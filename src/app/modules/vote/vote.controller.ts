import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { getCtx } from "../../../shared/tenantCtx";
import { voteServices } from "./vote.service";

const getSummary = catchAsync(async (req: Request, res: Response) => {
  const result = await voteServices.getSummary(getCtx(req), req.params.id);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Votes retrieved successfully", data: result });
});

const castVote = catchAsync(async (req: Request, res: Response) => {
  const result = await voteServices.castVote(getCtx(req), req.params.id, req.body.value);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Vote saved successfully", data: result });
});

const removeVote = catchAsync(async (req: Request, res: Response) => {
  const result = await voteServices.removeVote(getCtx(req), req.params.id);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Vote removed successfully", data: result });
});

export const voteControllers = { getSummary, castVote, removeVote };
