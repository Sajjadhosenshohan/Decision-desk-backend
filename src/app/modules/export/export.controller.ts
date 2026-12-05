import { Request, Response } from "express";
import catchAsync from "../../../shared/catchAsync";
import { getCtx } from "../../../shared/tenantCtx";
import { exportServices } from "./export.service";
import { ExportDecisionsQuery } from "./export.validation";

const exportDecisions = catchAsync(async (req: Request, res: Response) => {
  const csv = await exportServices.buildDecisionsCsv(getCtx(req), (req.query as ExportDecisionsQuery).status);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="decisions-${req.tenant.slug}.csv"`);
  res.send(csv);
});

export const exportControllers = { exportDecisions };
