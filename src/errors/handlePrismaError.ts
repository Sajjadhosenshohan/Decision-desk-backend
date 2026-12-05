import { Prisma } from "@prisma/client";
import { IGenericErrorResponse } from "../interfaces/common";

// Turns known database errors into client errors instead of 500s
const handlePrismaError = (error: Prisma.PrismaClientKnownRequestError): IGenericErrorResponse => {
  switch (error.code) {
    case "P2002": {
      const target = (error.meta?.target as string[] | string | undefined) ?? "value";
      const field = Array.isArray(target) ? target.join(", ") : String(target);
      return {
        statusCode: 409,
        message: "Already exists",
        errorMessages: [{ path: field, message: `This ${field} is already in use` }],
      };
    }
    case "P2025":
      return {
        statusCode: 404,
        message: "Record not found",
        errorMessages: [{ path: "", message: "Record not found" }],
      };
    case "P2003":
      return {
        statusCode: 409,
        message: "Blocked by related records",
        errorMessages: [{ path: "", message: "Other records still depend on this one" }],
      };
    default:
      return {
        statusCode: 500,
        message: "Database error",
        errorMessages: [{ path: "", message: "Database error" }],
      };
  }
};

export default handlePrismaError;
