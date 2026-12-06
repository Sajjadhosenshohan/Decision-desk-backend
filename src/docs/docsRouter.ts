import express, { Request, Response } from "express";
import { openApiSpec } from "./openapi";

// Swagger UI is loaded from a CDN, so the project needs no extra dependency.
const SWAGGER_VERSION = "5.17.14";
const CDN_ORIGIN = "https://cdnjs.cloudflare.com";
const CDN = `${CDN_ORIGIN}/ajax/libs/swagger-ui/${SWAGGER_VERSION}`;

const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>DecisionDesk API docs</title>
  <link rel="stylesheet" href="${CDN}/swagger-ui.min.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${CDN}/swagger-ui-bundle.min.js"></script>
  <script src="/docs/init.js"></script>
</body>
</html>`;

const initScript = `window.ui = SwaggerUIBundle({
  url: "/openapi.json",
  dom_id: "#swagger-ui",
  persistAuthorization: true,
  tryItOutEnabled: true,
});`;

// Helmet's default policy blocks the CDN, so this page gets its own policy. A CSP source with a path only
// matches that exact path, so the CDN origin is allowed instead.
const allowSwaggerAssets = (res: Response) => {
  res.setHeader(
    "Content-Security-Policy",
    `default-src 'self'; script-src 'self' ${CDN_ORIGIN}; style-src 'self' 'unsafe-inline' ${CDN_ORIGIN}; img-src 'self' data: https:; connect-src 'self'`
  );
};

const router = express.Router();

router.get("/openapi.json", (_req: Request, res: Response) => {
  res.json(openApiSpec);
});

router.get("/docs", (_req: Request, res: Response) => {
  allowSwaggerAssets(res);
  res.type("html").send(page);
});

router.get("/docs/init.js", (_req: Request, res: Response) => {
  res.type("application/javascript").send(initScript);
});

export default router;
