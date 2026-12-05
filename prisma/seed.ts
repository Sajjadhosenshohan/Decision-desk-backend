// Seeds the feature catalog, three plans, the Super Admin and three demo tenants.
// Safe to run again: it only creates what is missing. Run with "npm run db:seed".
import "dotenv/config";
import { DecisionStatus, PrismaClient, Role, VoteValue } from "@prisma/client";
import bcrypt from "bcryptjs";
import { FEATURE, FEATURE_CATALOG, FeatureKey } from "../src/app/constants/features";

const prisma = new PrismaClient();

const PLANS: { name: string; priceCents: number; features: FeatureKey[] }[] = [
  { name: "Free", priceCents: 0, features: [] },
  { name: "Pro", priceCents: 1900, features: [FEATURE.VOTING, FEATURE.INSIGHTS] },
  { name: "Enterprise", priceCents: 9900, features: [FEATURE.VOTING, FEATURE.INSIGHTS, FEATURE.EXPORT] },
];

type SeedDecision = { title: string; context: string; outcome: string; status: DecisionStatus; monthsAgo: number };

const DEMO_TENANTS: { name: string; slug: string; plan: string; decisions: SeedDecision[] }[] = [
  {
    name: "Acme Corp",
    slug: "acme",
    plan: "Free",
    decisions: [
      { title: "Use TypeScript for all new services", context: "Three runtime bugs last quarter came from untyped payloads.", outcome: "All new services start in TypeScript. Existing ones migrate when touched.", status: "ACCEPTED", monthsAgo: 5 },
      { title: "Move daily standups to async updates", context: "The team spans four time zones and the call fits nobody.", outcome: "Written update by 10:00 local time, one live sync on Thursdays.", status: "ACCEPTED", monthsAgo: 4 },
      { title: "Adopt a four-day release cadence", context: "Weekly releases bundle too many changes and hide regressions.", outcome: "Release every Tuesday and Thursday from the main branch.", status: "REJECTED", monthsAgo: 3 },
      { title: "Replace the old wiki with a docs folder in the repo", context: "The wiki is stale and nobody reviews edits.", outcome: "Docs live next to the code and change through pull requests.", status: "PROPOSED", monthsAgo: 1 },
      { title: "Pause the mobile app rewrite", context: "Web revenue is growing faster and needs the whole team.", outcome: "Revisit in Q3 once the billing work ships.", status: "PROPOSED", monthsAgo: 0 },
    ],
  },
  {
    name: "Globex Ltd",
    slug: "globex",
    plan: "Pro",
    decisions: [
      { title: "Choose PostgreSQL over MongoDB for the core product", context: "Our data is relational and reporting needs joins.", outcome: "PostgreSQL with Prisma. Mongo stays only for the legacy import.", status: "ACCEPTED", monthsAgo: 5 },
      { title: "Adopt trunk-based development", context: "Long-lived branches caused painful merges.", outcome: "Short branches, feature flags, merge to main daily.", status: "ACCEPTED", monthsAgo: 4 },
      { title: "Self-host the CI runners", context: "Hosted runners cost 40% more at our volume.", outcome: "Keep hosted runners until build time passes 20 minutes.", status: "REJECTED", monthsAgo: 3 },
      { title: "Introduce a design system team", context: "Three products ship three different buttons.", outcome: "Two engineers and one designer own a shared component library.", status: "ACCEPTED", monthsAgo: 2 },
      { title: "Move from REST to GraphQL", context: "Mobile needs fewer round trips.", outcome: "Keep REST, add a batched endpoint for mobile.", status: "SUPERSEDED", monthsAgo: 2 },
      { title: "Require two reviewers on payment code", context: "A single review missed a rounding error.", outcome: "Two approvals for anything under the payments folder.", status: "PROPOSED", monthsAgo: 1 },
      { title: "Run quarterly game days", context: "Our incident response is untested.", outcome: "One scheduled failure drill per quarter.", status: "PROPOSED", monthsAgo: 0 },
    ],
  },
  {
    name: "Initech",
    slug: "initech",
    plan: "Enterprise",
    decisions: [
      { title: "Standardize on pnpm workspaces", context: "Each team picked its own package manager.", outcome: "One monorepo layout with pnpm for all web projects.", status: "ACCEPTED", monthsAgo: 5 },
      { title: "Retire the on-premise reporting server", context: "It needs a full-time admin and is used twice a month.", outcome: "Move reports to the cloud warehouse by December.", status: "ACCEPTED", monthsAgo: 4 },
      { title: "Allow contractors in the main repository", context: "Access rules slow down short projects.", outcome: "Contractors get a sandbox repo, never main.", status: "REJECTED", monthsAgo: 3 },
      { title: "Encrypt all exports at rest", context: "Audit finding from the last compliance review.", outcome: "Exports are stored with per-tenant keys and expire after 7 days.", status: "ACCEPTED", monthsAgo: 2 },
      { title: "Adopt feature-flag service", context: "Releases and launches are tied together.", outcome: "Evaluate two vendors and pick one by the end of the quarter.", status: "PROPOSED", monthsAgo: 1 },
      { title: "Switch the intranet to single sign-on", context: "Password resets are the top support ticket.", outcome: "SSO for every internal tool, starting with HR.", status: "PROPOSED", monthsAgo: 0 },
    ],
  },
];

const monthsAgoDate = (months: number, dayOffset: number) => {
  const date = new Date();
  // This month's decisions are dated a few days back, never in the future
  if (months === 0) {
    date.setUTCDate(date.getUTCDate() - (dayOffset + 1));
    return date;
  }
  date.setUTCMonth(date.getUTCMonth() - months);
  date.setUTCDate(Math.min(27, 3 + dayOffset * 3));
  return date;
};

async function main() {
  const demoPassword = process.env.DEMO_PASSWORD;
  const superAdminEmail = process.env.SUPER_ADMIN_EMAIL;
  const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD;
  if (!demoPassword || !superAdminEmail || !superAdminPassword) {
    throw new Error("Set DEMO_PASSWORD, SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD in .env before seeding");
  }
  const rounds = Number(process.env.BCRYPT_SALT_ROUNDS) || 12;
  const demoHash = await bcrypt.hash(demoPassword, rounds);

  // Feature catalog
  for (const feature of FEATURE_CATALOG) {
    await prisma.feature.upsert({ where: { key: feature.key }, update: {}, create: feature });
  }

  // Plans and their features. Existing plans are left alone, so the Super Admin's changes survive a re-seed.
  for (const plan of PLANS) {
    const existing = await prisma.plan.findUnique({ where: { name: plan.name } });
    if (existing) continue;
    const features = await prisma.feature.findMany({ where: { key: { in: plan.features } }, select: { id: true } });
    await prisma.plan.create({
      data: {
        name: plan.name,
        priceCents: plan.priceCents,
        features: { create: features.map((feature) => ({ featureId: feature.id })) },
      },
    });
  }

  // Super Admin
  await prisma.user.upsert({
    where: { email: superAdminEmail.toLowerCase() },
    update: {},
    create: {
      name: process.env.SUPER_ADMIN_NAME || "Platform Admin",
      email: superAdminEmail.toLowerCase(),
      passwordHash: await bcrypt.hash(superAdminPassword, rounds),
      role: Role.SUPER_ADMIN,
    },
  });

  // Demo tenants
  for (const demo of DEMO_TENANTS) {
    if (await prisma.tenant.findUnique({ where: { slug: demo.slug } })) continue;
    const plan = await prisma.plan.findUniqueOrThrow({ where: { name: demo.plan } });

    const tenant = await prisma.tenant.create({ data: { name: demo.name, slug: demo.slug, planId: plan.id } });
    const admin = await prisma.user.create({
      data: { tenantId: tenant.id, name: `${demo.name} Admin`, email: `admin@${demo.slug}.test`, passwordHash: demoHash, role: Role.TENANT_ADMIN },
    });
    const member = await prisma.user.create({
      data: { tenantId: tenant.id, name: `${demo.name} Member`, email: `member@${demo.slug}.test`, passwordHash: demoHash, role: Role.MEMBER },
    });

    const decisionIds: string[] = [];
    for (const [index, item] of demo.decisions.entries()) {
      const createdAt = monthsAgoDate(item.monthsAgo, index);
      const decision = await prisma.decision.create({
        data: {
          tenantId: tenant.id,
          authorId: index % 2 === 0 ? admin.id : member.id,
          title: item.title,
          context: item.context,
          outcome: item.outcome,
          status: item.status,
          createdAt,
        },
      });
      decisionIds.push(decision.id);
    }

    // Votes exist for every tenant, but only plans with the "voting" feature expose them
    for (const [index, decisionId] of decisionIds.entries()) {
      await prisma.vote.create({
        data: { tenantId: tenant.id, decisionId, userId: admin.id, value: index % 3 === 2 ? VoteValue.DOWN : VoteValue.UP },
      });
      if (index % 2 === 0) {
        await prisma.vote.create({ data: { tenantId: tenant.id, decisionId, userId: member.id, value: VoteValue.UP } });
      }
    }
  }

  console.log("Seed complete");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
