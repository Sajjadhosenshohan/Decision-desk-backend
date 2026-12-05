import { Prisma } from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../lib/prisma";
import { CreatePlanInput, UpdatePlanInput } from "./plan.validation";

const planSelect = {
  id: true,
  name: true,
  priceCents: true,
  features: { select: { feature: { select: { key: true } } } },
  _count: { select: { tenants: true } },
} satisfies Prisma.PlanSelect;

type PlanRow = Prisma.PlanGetPayload<{ select: typeof planSelect }>;

// Flat shape for the API: feature keys instead of join rows
const toPlanDto = (plan: PlanRow) => ({
  id: plan.id,
  name: plan.name,
  priceCents: plan.priceCents,
  features: plan.features.map((item) => item.feature.key).sort(),
  tenantCount: plan._count.tenants,
});

const getPlan = async (id: string) => {
  const plan = await prisma.plan.findUnique({ where: { id }, select: planSelect });
  if (!plan) throw new ApiError(httpStatus.NOT_FOUND, "Plan not found");
  return toPlanDto(plan);
};

const listPlans = async () => {
  const plans = await prisma.plan.findMany({ select: planSelect, orderBy: { priceCents: "asc" } });
  return plans.map(toPlanDto);
};

const createPlan = async (input: CreatePlanInput) => {
  const features = await prisma.feature.findMany({
    where: { key: { in: input.featureKeys } },
    select: { id: true, key: true },
  });
  const unknown = input.featureKeys.filter((key) => !features.some((feature) => feature.key === key));
  if (unknown.length > 0) {
    throw new ApiError(httpStatus.BAD_REQUEST, `Unknown feature: ${unknown.join(", ")}`);
  }

  const plan = await prisma.plan.create({
    data: {
      name: input.name,
      priceCents: input.priceCents,
      features: { create: features.map((feature) => ({ featureId: feature.id })) },
    },
    select: planSelect,
  });
  return toPlanDto(plan);
};

const updatePlan = async (id: string, input: UpdatePlanInput) => {
  await getPlan(id);
  const plan = await prisma.plan.update({ where: { id }, data: input, select: planSelect });
  return toPlanDto(plan);
};

// Turns one feature on or off for a plan. Takes effect on the next request of every tenant on that plan.
const setFeature = async (planId: string, key: string, enabled: boolean) => {
  await getPlan(planId);
  const feature = await prisma.feature.findUnique({ where: { key }, select: { id: true } });
  if (!feature) throw new ApiError(httpStatus.NOT_FOUND, "Feature not found");

  if (enabled) {
    await prisma.planFeature.createMany({ data: [{ planId, featureId: feature.id }], skipDuplicates: true });
  } else {
    await prisma.planFeature.deleteMany({ where: { planId, featureId: feature.id } });
  }
  return getPlan(planId);
};

export const planServices = { listPlans, createPlan, updatePlan, setFeature };
