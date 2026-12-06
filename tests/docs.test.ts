import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../src/app";

describe("API docs", () => {
  it("serves the OpenAPI spec", async () => {
    const res = await request(app).get("/openapi.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toMatch(/^3\./);
    expect(Object.keys(res.body.paths)).toContain("/plans/{id}/features/{key}");
  });

  it("serves the Swagger UI page with a policy that allows its scripts", async () => {
    const res = await request(app).get("/docs");
    expect(res.status).toBe(200);
    expect(res.text).toContain("swagger-ui");
    expect(res.headers["content-security-policy"]).toContain("cdnjs.cloudflare.com");
  });
});
