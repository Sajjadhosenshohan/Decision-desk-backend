import prisma from "../../../lib/prisma";

const listFeatures = () =>
  prisma.feature.findMany({
    select: { id: true, key: true, name: true, description: true },
    orderBy: { name: "asc" },
  });

export const featureServices = { listFeatures };
