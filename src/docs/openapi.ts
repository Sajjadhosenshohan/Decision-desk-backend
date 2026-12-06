// OpenAPI 3 description of the API. Served as JSON at /openapi.json and shown by Swagger UI at /docs.
// It is written by hand on purpose: no extra dependency, and the spec is easy to read next to the routes.

type Json = Record<string, unknown>;

const uuid = { type: "string", format: "uuid" };
const status = { type: "string", enum: ["PROPOSED", "ACCEPTED", "REJECTED", "SUPERSEDED"] };

const idParam = { name: "id", in: "path", required: true, schema: uuid };
const pageParams = [
  { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 50 } },
];

const body = (schema: Json, example?: Json) => ({
  required: true,
  content: { "application/json": { schema, ...(example ? { example } : {}) } },
});

const ok = (description: string) => ({
  description,
  content: { "application/json": { schema: { $ref: "#/components/schemas/Envelope" } } },
});

const errors = {
  "401": { $ref: "#/components/responses/Unauthorized" },
  "403": { $ref: "#/components/responses/Forbidden" },
};

const secured = [{ bearerAuth: [] }];

const tenantHeader = {
  name: "X-Tenant-Id",
  in: "header",
  required: false,
  description: "Super Admin only. Read one workspace (GET requests only).",
  schema: uuid,
};

const op = (tag: string, summary: string, extra: Json = {}) => ({
  tags: [tag],
  summary,
  security: secured,
  responses: { "200": ok("Success"), ...errors },
  ...extra,
});

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "DecisionDesk API",
    version: "1.0.0",
    description: [
      "Multi-tenant SaaS API for logging team decisions.",
      "",
      "**How to try it:** call `POST /auth/login` with a test account, copy the `token` from the result,",
      "press the green **Authorize** button and paste the token. Then every request sends it.",
      "",
      "**Test accounts** (password for all demo users: `Demo-2027-Pass`):",
      "`superadmin@decisiondesk.dev` (password `SuperAdmin-2027!`), `admin@acme.test` (Free),",
      "`admin@globex.test` (Pro), `admin@initech.test` (Enterprise). Members: `member@<tenant>.test`.",
      "",
      "Every success is `{ success, message, meta, result }`. Every error is `{ success: false, message, code?, errorMessages[] }`.",
      "Features that are not in the tenant's plan answer `403` with `code: FEATURE_NOT_IN_PLAN`.",
    ].join("\n"),
  },
  servers: [{ url: "/api/v1", description: "This server" }],
  tags: [
    { name: "Auth" },
    { name: "Platform (Super Admin)", description: "Plans, features and tenants" },
    { name: "Team (Tenant Admin)" },
    { name: "Decisions" },
    { name: "Voting", description: "Needs the `voting` feature in the plan" },
    { name: "Insights", description: "Needs the `insights` feature in the plan" },
    { name: "Export", description: "Needs the `export` feature in the plan" },
  ],
  paths: {
    "/auth/login": {
      post: {
        tags: ["Auth"],
        summary: "Sign in and get a JWT",
        requestBody: body(
          {
            type: "object",
            required: ["email", "password"],
            properties: { email: { type: "string", format: "email" }, password: { type: "string" } },
          },
          { email: "admin@globex.test", password: "Demo-2027-Pass" }
        ),
        responses: {
          "200": ok("result: { token }"),
          "401": { $ref: "#/components/responses/Unauthorized" },
          "429": { description: "Too many login attempts" },
        },
      },
    },
    "/auth/me": {
      get: op("Auth", "Who am I? Profile, workspace, plan and feature keys (the frontend uses this to lock or unlock screens)"),
    },

    "/features": { get: op("Platform (Super Admin)", "List the switchable features") },
    "/plans": {
      get: op("Platform (Super Admin)", "List plans with their features"),
      post: op("Platform (Super Admin)", "Create a plan", {
        requestBody: body(
          {
            type: "object",
            required: ["name"],
            properties: {
              name: { type: "string" },
              priceCents: { type: "integer", minimum: 0 },
              featureKeys: { type: "array", items: { type: "string", enum: ["voting", "insights", "export"] } },
            },
          },
          { name: "Team", priceCents: 1900, featureKeys: ["voting"] }
        ),
      }),
    },
    "/plans/{id}": {
      patch: op("Platform (Super Admin)", "Rename a plan or change its price", {
        parameters: [idParam],
        requestBody: body(
          { type: "object", properties: { name: { type: "string" }, priceCents: { type: "integer" } } },
          { priceCents: 2900 }
        ),
      }),
    },
    "/plans/{id}/features/{key}": {
      patch: op("Platform (Super Admin)", "Switch one feature on or off for a plan (applies on the tenants' next request)", {
        parameters: [idParam, { name: "key", in: "path", required: true, schema: { type: "string", enum: ["voting", "insights", "export"] } }],
        requestBody: body({ type: "object", required: ["enabled"], properties: { enabled: { type: "boolean" } } }, { enabled: true }),
      }),
    },
    "/tenants": {
      get: op("Platform (Super Admin)", "List tenants", {
        parameters: [...pageParams, { name: "q", in: "query", schema: { type: "string" } }],
      }),
      post: op("Platform (Super Admin)", "Create a tenant together with its first Tenant Admin", {
        requestBody: body(
          {
            type: "object",
            required: ["name", "planId", "admin"],
            properties: {
              name: { type: "string" },
              slug: { type: "string", description: "Optional. Lowercase letters, numbers and hyphens" },
              planId: uuid,
              admin: {
                type: "object",
                required: ["name", "email", "password"],
                properties: { name: { type: "string" }, email: { type: "string" }, password: { type: "string", minLength: 8 } },
              },
            },
          },
          { name: "Umbrella Inc", planId: "<plan uuid>", admin: { name: "Una Admin", email: "una@umbrella.test", password: "Strong-Pass-123" } }
        ),
      }),
    },
    "/tenants/{id}": {
      get: op("Platform (Super Admin)", "Get one tenant", { parameters: [idParam] }),
      patch: op("Platform (Super Admin)", "Change a tenant's name or plan, or suspend it (isActive: false)", {
        parameters: [idParam],
        requestBody: body(
          { type: "object", properties: { name: { type: "string" }, planId: uuid, isActive: { type: "boolean" } } },
          { isActive: false }
        ),
      }),
    },

    "/users": {
      get: op("Team (Tenant Admin)", "List the people in my workspace", { parameters: pageParams }),
      post: op("Team (Tenant Admin)", "Add a person to my workspace", {
        requestBody: body(
          {
            type: "object",
            required: ["name", "email", "password"],
            properties: {
              name: { type: "string" },
              email: { type: "string" },
              password: { type: "string", minLength: 8 },
              role: { type: "string", enum: ["TENANT_ADMIN", "MEMBER"], default: "MEMBER" },
            },
          },
          { name: "New Person", email: "new@globex.test", password: "Strong-Pass-123", role: "MEMBER" }
        ),
      }),
    },
    "/users/{id}": {
      patch: op("Team (Tenant Admin)", "Change a person's name or role, or deactivate them", {
        parameters: [idParam],
        requestBody: body(
          {
            type: "object",
            properties: { name: { type: "string" }, role: { type: "string", enum: ["TENANT_ADMIN", "MEMBER"] }, isActive: { type: "boolean" } },
          },
          { isActive: false }
        ),
      }),
    },

    "/decisions": {
      get: op("Decisions", "List my workspace's decisions", {
        parameters: [tenantHeader, ...pageParams, { name: "status", in: "query", schema: status }, { name: "q", in: "query", schema: { type: "string" } }],
      }),
      post: op("Decisions", "Record a decision", {
        requestBody: body(
          {
            type: "object",
            required: ["title", "context", "outcome"],
            properties: { title: { type: "string", minLength: 3 }, context: { type: "string" }, outcome: { type: "string" } },
          },
          { title: "Use PostgreSQL", context: "We need relational data and strong consistency.", outcome: "PostgreSQL for all services." }
        ),
        responses: { "201": ok("Created"), "400": { $ref: "#/components/responses/ValidationError" }, ...errors },
      }),
    },
    "/decisions/{id}": {
      get: op("Decisions", "Get one decision (another tenant's decision returns 404)", {
        parameters: [idParam, tenantHeader],
        responses: { "200": ok("Success"), "404": { $ref: "#/components/responses/NotFound" }, ...errors },
      }),
      patch: op("Decisions", "Edit a decision (author or Tenant Admin)", {
        parameters: [idParam],
        requestBody: body(
          { type: "object", properties: { title: { type: "string" }, context: { type: "string" }, outcome: { type: "string" } } },
          { outcome: "PostgreSQL, hosted on Neon." }
        ),
      }),
      delete: op("Decisions", "Delete a decision (Tenant Admin)", { parameters: [idParam] }),
    },
    "/decisions/{id}/status": {
      patch: op("Decisions", "Move a decision to a new status (Tenant Admin). Allowed: PROPOSED to ACCEPTED or REJECTED, ACCEPTED to SUPERSEDED, REJECTED to PROPOSED", {
        parameters: [idParam],
        requestBody: body({ type: "object", required: ["status"], properties: { status } }, { status: "ACCEPTED" }),
      }),
    },

    "/decisions/{id}/votes": {
      get: op("Voting", "Vote totals for a decision, and my own vote", { parameters: [idParam, tenantHeader] }),
    },
    "/decisions/{id}/vote": {
      put: op("Voting", "Cast or change my vote", {
        parameters: [idParam],
        requestBody: body({ type: "object", required: ["value"], properties: { value: { type: "string", enum: ["UP", "DOWN"] } } }, { value: "UP" }),
      }),
      delete: op("Voting", "Remove my vote", { parameters: [idParam] }),
    },

    "/insights/summary": {
      get: op("Insights", "Counts by status and decisions per month (last 6 months)", { parameters: [tenantHeader] }),
    },
    "/export/decisions": {
      get: op("Export", "Download decisions as CSV (Enterprise plan)", {
        parameters: [tenantHeader, { name: "status", in: "query", schema: status }],
        responses: { "200": { description: "CSV file", content: { "text/csv": { schema: { type: "string" } } } }, ...errors },
      }),
    },
  },
  components: {
    securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
    schemas: {
      Envelope: {
        type: "object",
        properties: {
          success: { type: "boolean" },
          message: { type: "string" },
          meta: { type: "object", nullable: true, properties: { page: { type: "integer" }, limit: { type: "integer" }, total: { type: "integer" } } },
          result: { nullable: true },
        },
      },
      Error: {
        type: "object",
        properties: {
          success: { type: "boolean", example: false },
          message: { type: "string" },
          code: { type: "string", example: "FEATURE_NOT_IN_PLAN" },
          errorMessages: { type: "array", items: { type: "object", properties: { path: { type: "string" }, message: { type: "string" } } } },
        },
      },
    },
    responses: {
      Unauthorized: { description: "Missing, invalid or expired token", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      Forbidden: {
        description: "Wrong role, feature not in the plan (FEATURE_NOT_IN_PLAN) or read-only workspace",
        content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } },
      },
      NotFound: { description: "Not found (also returned for another tenant's record)", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
      ValidationError: { description: "Input failed validation", content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } },
    },
  },
};
