import { afterAll, beforeAll, describe, expect, it } from "vitest";
import prisma from "../src/lib/prisma";
import { api, BASE, bearer, login, newDecision, SUPER_ADMIN } from "./helpers";

describe("feature gating", () => {
  let acmeAdmin: string; // Free
  let globexAdmin: string; // Pro
  let globexMember: string;
  let initechAdmin: string; // Enterprise
  let superAdmin: string;
  const createdIds: string[] = [];

  beforeAll(async () => {
    [acmeAdmin, globexAdmin, globexMember, initechAdmin, superAdmin] = await Promise.all([
      login("admin@acme.test"),
      login("admin@globex.test"),
      login("member@globex.test"),
      login("admin@initech.test"),
      login(SUPER_ADMIN.email, SUPER_ADMIN.password),
    ]);
  });

  afterAll(async () => {
    await prisma.decision.deleteMany({ where: { id: { in: createdIds } } });
  });

  it("blocks every gated API on the Free plan with FEATURE_NOT_IN_PLAN", async () => {
    const insights = await api.get(`${BASE}/insights/summary`).set(bearer(acmeAdmin));
    expect(insights.status).toBe(403);
    expect(insights.body.code).toBe("FEATURE_NOT_IN_PLAN");

    expect((await api.get(`${BASE}/export/decisions`).set(bearer(acmeAdmin))).status).toBe(403);

    const decision = await prisma.decision.findFirstOrThrow({ where: { tenant: { slug: "acme" } } });
    const vote = await api.put(`${BASE}/decisions/${decision.id}/vote`).set(bearer(acmeAdmin)).send({ value: "UP" });
    expect(vote.status).toBe(403);
    expect(vote.body.code).toBe("FEATURE_NOT_IN_PLAN");
  });

  it("keeps core decisions available on every plan", async () => {
    expect((await api.get(`${BASE}/decisions`).set(bearer(acmeAdmin))).status).toBe(200);
  });

  it("allows insights on Pro and shows six months of data", async () => {
    const res = await api.get(`${BASE}/insights/summary`).set(bearer(globexAdmin));
    expect(res.status).toBe(200);
    expect(res.body.result.perMonth).toHaveLength(6);
    expect(res.body.result.total).toBeGreaterThan(0);
  });

  it("allows export only on Enterprise and escapes spreadsheet formulas", async () => {
    expect((await api.get(`${BASE}/export/decisions`).set(bearer(globexAdmin))).status).toBe(403);

    const created = await api
      .post(`${BASE}/decisions`)
      .set(bearer(initechAdmin))
      .send(newDecision('=HYPERLINK("http://evil.test","click")'));
    createdIds.push(created.body.result.id);

    const res = await api.get(`${BASE}/export/decisions`).set(bearer(initechAdmin));
    expect(res.status).toBe(200);
    expect(res.headers["content-type"]).toContain("text/csv");
    expect(res.text).toContain("id,title,status,author,created_at,context,outcome");
    expect(res.text).toContain(`'=HYPERLINK`);
    expect(res.text).not.toContain(",=HYPERLINK");
  });

  it("lets a member vote once, change the vote and remove it", async () => {
    const decision = await prisma.decision.findFirstOrThrow({ where: { tenant: { slug: "globex" }, status: "PROPOSED" } });
    const url = `${BASE}/decisions/${decision.id}/vote`;
    await api.delete(url).set(bearer(globexMember)); // start clean

    const up = await api.put(url).set(bearer(globexMember)).send({ value: "UP" });
    expect(up.body.result.myVote).toBe("UP");
    const down = await api.put(url).set(bearer(globexMember)).send({ value: "DOWN" });
    expect(down.body.result.myVote).toBe("DOWN");
    expect(down.body.result.up + down.body.result.down).toBe(
      await prisma.vote.count({ where: { decisionId: decision.id } })
    );
    const removed = await api.delete(url).set(bearer(globexMember));
    expect(removed.body.result.myVote).toBeNull();

    expect((await api.put(url).set(bearer(globexMember)).send({ value: "MAYBE" })).status).toBe(400);
  });

  it("applies a plan change on the very next request, without a new login", async () => {
    const pro = await prisma.plan.findUniqueOrThrow({ where: { name: "Pro" } });
    const toggle = (enabled: boolean) =>
      api.patch(`${BASE}/plans/${pro.id}/features/export`).set(bearer(superAdmin)).send({ enabled });

    try {
      expect((await toggle(true)).status).toBe(200);
      expect((await api.get(`${BASE}/export/decisions`).set(bearer(globexAdmin))).status).toBe(200);
    } finally {
      expect((await toggle(false)).status).toBe(200);
    }
    expect((await api.get(`${BASE}/export/decisions`).set(bearer(globexAdmin))).status).toBe(403);
  });
});

describe("roles and access", () => {
  let acmeAdmin: string;
  let acmeMember: string;
  let superAdmin: string;
  const createdIds: string[] = [];

  beforeAll(async () => {
    [acmeAdmin, acmeMember, superAdmin] = await Promise.all([
      login("admin@acme.test"),
      login("member@acme.test"),
      login(SUPER_ADMIN.email, SUPER_ADMIN.password),
    ]);
  });

  afterAll(async () => {
    await prisma.decision.deleteMany({ where: { id: { in: createdIds } } });
  });

  it("rejects missing, malformed and unknown credentials with the same message", async () => {
    expect((await api.get(`${BASE}/decisions`)).status).toBe(401);
    expect((await api.get(`${BASE}/decisions`).set(bearer("not-a-token"))).status).toBe(401);

    const wrongPassword = await api.post(`${BASE}/auth/login`).send({ email: "admin@acme.test", password: "wrong-password" });
    const unknownEmail = await api.post(`${BASE}/auth/login`).send({ email: "nobody@acme.test", password: "wrong-password" });
    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });

  it("keeps team management and status changes for Tenant Admins", async () => {
    const newUser = { name: "Test User", email: "test.user@acme.test", password: "Sup3rSecret!" };
    expect((await api.post(`${BASE}/users`).set(bearer(acmeMember)).send(newUser)).status).toBe(403);

    const decision = await api.post(`${BASE}/decisions`).set(bearer(acmeMember)).send(newDecision("Needs a status"));
    createdIds.push(decision.body.result.id);
    const statusUrl = `${BASE}/decisions/${decision.body.result.id}/status`;
    expect((await api.patch(statusUrl).set(bearer(acmeMember)).send({ status: "ACCEPTED" })).status).toBe(403);
    expect((await api.patch(statusUrl).set(bearer(acmeAdmin)).send({ status: "ACCEPTED" })).status).toBe(200);
    // ACCEPTED cannot go back to REJECTED
    expect((await api.patch(statusUrl).set(bearer(acmeAdmin)).send({ status: "REJECTED" })).status).toBe(409);
  });

  it("does not let a member edit someone else's decision, but lets the admin", async () => {
    const adminDecision = await prisma.decision.findFirstOrThrow({
      where: { tenant: { slug: "acme" }, author: { email: "admin@acme.test" } },
    });
    const url = `${BASE}/decisions/${adminDecision.id}`;
    expect((await api.patch(url).set(bearer(acmeMember)).send({ title: "Not allowed" })).status).toBe(403);
    expect((await api.patch(url).set(bearer(acmeAdmin)).send({ title: adminDecision.title })).status).toBe(200);
  });

  it("keeps platform routes for the Super Admin", async () => {
    expect((await api.get(`${BASE}/plans`).set(bearer(acmeAdmin))).status).toBe(403);
    expect((await api.get(`${BASE}/tenants`).set(bearer(acmeAdmin))).status).toBe(403);
    const plans = await api.get(`${BASE}/plans`).set(bearer(superAdmin));
    expect(plans.status).toBe(200);
    expect(plans.body.result.map((p: { name: string }) => p.name)).toEqual(["Free", "Pro", "Enterprise"]);
  });

  it("gives the Super Admin read-only access to one workspace through X-Tenant-Id", async () => {
    const acme = await prisma.tenant.findUniqueOrThrow({ where: { slug: "acme" } });

    expect((await api.get(`${BASE}/decisions`).set(bearer(superAdmin))).status).toBe(400); // no header
    const read = await api.get(`${BASE}/decisions`).set(bearer(superAdmin)).set("X-Tenant-Id", acme.id);
    expect(read.status).toBe(200);
    expect(read.body.meta.total).toBeGreaterThan(0);

    const write = await api.post(`${BASE}/decisions`).set(bearer(superAdmin)).set("X-Tenant-Id", acme.id).send(newDecision("Nope"));
    expect(write.status).toBe(403);
    expect(write.body.code).toBe("READ_ONLY_WORKSPACE");
  });

  it("blocks a suspended tenant immediately, even with an existing token", async () => {
    const acme = await prisma.tenant.findUniqueOrThrow({ where: { slug: "acme" } });
    const setActive = (isActive: boolean) =>
      api.patch(`${BASE}/tenants/${acme.id}`).set(bearer(superAdmin)).send({ isActive });

    try {
      expect((await setActive(false)).status).toBe(200);
      const blocked = await api.get(`${BASE}/decisions`).set(bearer(acmeAdmin));
      expect(blocked.status).toBe(403);
      expect(blocked.body.code).toBe("TENANT_SUSPENDED");
      expect((await api.post(`${BASE}/auth/login`).send({ email: "admin@acme.test", password: process.env.DEMO_PASSWORD })).status).toBe(403);
    } finally {
      await setActive(true);
    }
    expect((await api.get(`${BASE}/decisions`).set(bearer(acmeAdmin))).status).toBe(200);
  });

  it("validates input with one error shape", async () => {
    const badId = await api.get(`${BASE}/decisions/not-a-uuid`).set(bearer(acmeAdmin));
    expect(badId.status).toBe(400);
    expect(badId.body.success).toBe(false);
    expect(Array.isArray(badId.body.errorMessages)).toBe(true);

    const emptyBody = await api.post(`${BASE}/decisions`).set(bearer(acmeAdmin)).send({});
    expect(emptyBody.status).toBe(400);
    expect(emptyBody.body.message).toBe("Validation Error");
  });

  it("creates a tenant with its first admin in one call", async () => {
    const free = await prisma.plan.findUniqueOrThrow({ where: { name: "Free" } });
    const slug = `test-${Date.now()}`;
    const res = await api
      .post(`${BASE}/tenants`)
      .set(bearer(superAdmin))
      .send({
        name: "Test Workspace",
        slug,
        planId: free.id,
        admin: { name: "Test Admin", email: `admin@${slug}.test`, password: "Sup3rSecret!" },
      });

    try {
      expect(res.status).toBe(201);
      expect(res.body.result.userCount).toBe(1);
      // The new admin can sign in, and a duplicate email is a clean 409
      expect((await login(`admin@${slug}.test`, "Sup3rSecret!")).length).toBeGreaterThan(20);
      const duplicate = await api
        .post(`${BASE}/tenants`)
        .set(bearer(superAdmin))
        .send({ name: "Other", planId: free.id, admin: { name: "Dup", email: `admin@${slug}.test`, password: "Sup3rSecret!" } });
      expect(duplicate.status).toBe(409);
    } finally {
      await prisma.tenant.deleteMany({ where: { slug } });
      await prisma.tenant.deleteMany({ where: { slug: "other" } });
    }
  });
});
