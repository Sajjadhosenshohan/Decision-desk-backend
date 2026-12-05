import { NextFunction, Request, Response } from "express";
import { ZodTypeAny } from "zod";

type Schemas = { body?: ZodTypeAny; query?: ZodTypeAny; params?: ZodTypeAny };

// Replaces body, query and params with the parsed result, so unknown fields never reach a service.
const validateRequest =
  (schemas: Schemas) => async (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.body) req.body = await schemas.body.parseAsync(req.body);
      if (schemas.query) req.query = await schemas.query.parseAsync(req.query);
      if (schemas.params) req.params = await schemas.params.parseAsync(req.params);
      next();
    } catch (err) {
      next(err);
    }
  };

export default validateRequest;
