import { Prisma } from "@prisma/client";
import { NextFunction, Request, Response } from "express";
import httpStatus from "http-status";
import { ZodError } from "zod";
import config from "../../config";
import ApiError from "../../errors/ApiErrors";
import handlePrismaError from "../../errors/handlePrismaError";
import handleZodError from "../../errors/handleZodError";
import { IGenericErrorMessage } from "../../interfaces/error";

// Every error leaves the API in one shape: { success: false, message, code?, errorMessages }
const GlobalErrorHandler = (error: any, _req: Request, res: Response, _next: NextFunction) => {
  let statusCode: number = httpStatus.INTERNAL_SERVER_ERROR;
  let message: string = error?.message || "Something went wrong!";
  let code: string | undefined;
  let errorMessages: IGenericErrorMessage[] = [];

  if (error instanceof ZodError) {
    ({ statusCode, message, errorMessages } = handleZodError(error));
  } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
    ({ statusCode, message, errorMessages } = handlePrismaError(error));
  } else if (error instanceof ApiError) {
    statusCode = error.statusCode;
    message = error.message;
    code = error.code;
  } else if (error?.type === "entity.parse.failed") {
    statusCode = httpStatus.BAD_REQUEST;
    message = "Malformed JSON in request body";
  } else if (error?.type === "entity.too.large") {
    statusCode = httpStatus.REQUEST_ENTITY_TOO_LARGE;
    message = "Request body is too large";
  }

  // Never leak internal details for server errors in production
  if (statusCode === httpStatus.INTERNAL_SERVER_ERROR && config.env === "production") {
    message = "Internal server error";
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  res.status(statusCode).json({ success: false, message, code, errorMessages });
};

export default GlobalErrorHandler;
