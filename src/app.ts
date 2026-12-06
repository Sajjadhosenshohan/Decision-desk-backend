import cors from "cors";
import express, { Application, Request, Response } from "express";
import helmet from "helmet";
import httpStatus from "http-status";
import config from "./config";
import router from "./app/routes";
import GlobalErrorHandler from "./app/middlewares/globalErrorHandler";
import rateLimiter from "./app/middlewares/rateLimiter";
import docsRouter from "./docs/docsRouter";

const app: Application = express();

app.set("trust proxy", config.trust_proxy);

app.use(helmet());
app.use(
  cors({
    origin: config.cors_origins.length > 0 ? config.cors_origins : false,
    exposedHeaders: ["Content-Disposition"],
  })
);
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: true, limit: "10kb" }));

app.get("/health", (_req: Request, res: Response) => {
  res.status(httpStatus.OK).json({ success: true, message: "API is running" });
});

// Interactive API docs (Swagger UI) and the OpenAPI JSON behind it
app.use(docsRouter);

// Global per-IP limit for the whole API. Login adds a stricter limit on top.
app.use("/api", rateLimiter(config.rate_limit.api_window_minutes, config.rate_limit.api_max_requests));

app.use("/api/v1", router);

app.use((req: Request, res: Response) => {
  res.status(httpStatus.NOT_FOUND).json({
    success: false,
    message: "API NOT FOUND!",
    errorMessages: [{ path: req.originalUrl, message: "Your requested path is not found" }],
  });
});

app.use(GlobalErrorHandler);

export default app;
