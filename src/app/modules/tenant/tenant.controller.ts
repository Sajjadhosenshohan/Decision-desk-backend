import { Request, Response } from "express";
import httpStatus from "http-status";
import catchAsync from "../../../shared/catchAsync";
import sendResponse from "../../../shared/sendResponse";
import { tenantServices } from "./tenant.service";
import { ListTenantsQuery } from "./tenant.validation";

const listTenants = catchAsync(async (req: Request, res: Response) => {
  const { tenants, meta } = await tenantServices.listTenants(req.query as ListTenantsQuery);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Tenants retrieved successfully", meta, data: tenants });
});

const getTenant = catchAsync(async (req: Request, res: Response) => {
  const result = await tenantServices.getTenant(req.params.id);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Tenant retrieved successfully", data: result });
});

const createTenant = catchAsync(async (req: Request, res: Response) => {
  const result = await tenantServices.createTenant(req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.CREATED, message: "Tenant created successfully", data: result });
});

const updateTenant = catchAsync(async (req: Request, res: Response) => {
  const result = await tenantServices.updateTenant(req.params.id, req.body);
  sendResponse(res, { success: true, statusCode: httpStatus.OK, message: "Tenant updated successfully", data: result });
});

export const tenantControllers = { listTenants, getTenant, createTenant, updateTenant };
