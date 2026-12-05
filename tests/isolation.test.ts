import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "../src/lib/prisma";
import { api, BASE, bearer, login, newDecision } from "./helpers";

// Tenant isolation: the most important property of the system.
describe("tenant isolation", () => {
  let acmeAdmin: string;
  let globexAdmin: string;
  let globexMember: string;
  let acmeDecisionId: string;
  const createdIds: string[] = [];

  beforeAll(async () => {
    [acmeAdmin, globexAdmin, globexMember] = await Promise.all([
      login("admin@acme.test"),
      login("admin@globex.test"),
      login("member@globex.test"),
    ]);

    const created = await api.post(`${BASE}/decisions`).set(bearer(acmeAdmin)).send(newDecision("Acme private decision"));
    expect(created.status).toBe(201);
    acmeDecisionId = created.body.result.id;
    createdIds.push(acmeDecisionId);
  });

  afterAll(async () => {
    await prisma.decision.deleteMany({ where: { id: { in: createdIds } } });
    await prisma.$disconnect();
  });

  it("does not show another tenant's decision in a list", async () => {
    const res = await api.get(`${BASE}/decisions?limit=50`).set(bearer(globexAdmin));
    expect(res.status).toBe(200);
    const ids = res.body.result.map((d: { id: string }) => d.id);
    expect(ids).not.toContain(acmeDecisionId);
  });

  it("returns 404 when another tenant's decision ID is read, edited, re-statused or deleted", async () => {
    const url = `${BASE}/decisions/${acmeDecisionId}`;
    expect((await api.get(url).set(bearer(globexAdmin))).status).toBe(404);
    expect((await api.patch(url).set(bearer(globexAdmin)).send({ title: "Hijacked" })).status).toBe(404);
    expect((await api.patch(`${url}/status`).set(bearer(globexAdmin)).send({ status: "ACCEPTED" })).status).toBe(404);
    expect((await api.delete(url).set(bearer(globexAdmin))).status).toBe(404);

    // The decision is untouched
    const still = await prisma.decision.findUnique({ where: { id: acmeDecisionId } });
    expect(still?.title).toBe("Acme private decision");
  });

  it("ignores a tenantId sent in the request body", async () => {
    const acme = await prisma.tenant.findUniqueOrThrow({ where: { slug: "acme" } });
    const res = await api
      .post(`${BASE}/decisions`)
      .set(bearer(globexMember))
      .send({ ...newDecision("Tenant spoof attempt"), tenantId: acme.id });
    expect(res.status).toBe(201);
    createdIds.push(res.body.result.id);

    const stored = await prisma.decision.findUniqueOrThrow({ where: { id: res.body.result.id } });
    const globex = await prisma.tenant.findUniqueOrThrow({ where: { slug: "globex" } });
    expect(stored.tenantId).toBe(globex.id);
  });

  it("ignores an X-Tenant-Id header from a tenant user", async () => {
    const acme = await prisma.tenant.findUniqueOrThrow({ where: { slug: "acme" } });
    const res = await api.get(`${BASE}/decisions?limit=50`).set(bearer(globexAdmin)).set("X-Tenant-Id", acme.id);
    expect(res.status).toBe(200);
    const ids = res.body.result.map((d: { id: string }) => d.id);
    expect(ids).not.toContain(acmeDecisionId);
  });

  it("lists only the caller's own team and cannot edit another tenant's user", async () => {
    const team = await api.get(`${BASE}/users`).set(bearer(globexAdmin));
    expect(team.status).toBe(200);
    const emails = team.body.result.map((u: { email: string }) => u.email);
    expect(emails.every((email: string) => email.endsWith("@globex.test"))).toBe(true);

    const acmeMember = await prisma.user.findUniqueOrThrow({ where: { email: "member@acme.test" } });
    const res = await api.patch(`${BASE}/users/${acmeMember.id}`).set(bearer(globexAdmin)).send({ isActive: false });
    expect(res.status).toBe(404);
  });

  it("cannot vote on another tenant's decision", async () => {
    const res = await api.put(`${BASE}/decisions/${acmeDecisionId}/vote`).set(bearer(globexMember)).send({ value: "UP" });
    expect(res.status).toBe(404);
  });
});
