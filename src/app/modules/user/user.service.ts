import { Prisma } from "@prisma/client";
import httpStatus from "http-status";
import ApiError from "../../../errors/ApiErrors";
import { buildMeta, getPagination } from "../../../shared/pagination";
import { password } from "../../../shared/password";
import { TenantCtx } from "../../../shared/tenantCtx";
import { CreateUserInput, ListUsersQuery, UpdateUserInput } from "./user.validation";

// Never select passwordHash
const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

const listUsers = async (ctx: TenantCtx, query: ListUsersQuery) => {
  const { page, limit, skip } = getPagination(query);
  const [users, total] = await Promise.all([
    ctx.db.user.findMany({ select: publicUserSelect, orderBy: { createdAt: "asc" }, skip, take: limit }),
    ctx.db.user.count(),
  ]);
  return { users, meta: buildMeta(page, limit, total) };
};

const createUser = async (ctx: TenantCtx, input: CreateUserInput) => {
  const passwordHash = await password.hash(input.password);
  return ctx.db.user.create({
    data: {
      tenantId: ctx.tenantId,
      name: input.name,
      email: input.email,
      role: input.role,
      passwordHash,
    },
    select: publicUserSelect,
  });
};

const updateUser = async (ctx: TenantCtx, id: string, input: UpdateUserInput) => {
  const existing = await ctx.db.user.findFirst({ where: { id }, select: { id: true } });
  if (!existing) throw new ApiError(httpStatus.NOT_FOUND, "User not found");

  // An admin who demotes or deactivates themselves could leave the workspace with no admin
  const changesOwnAccess = input.isActive === false || (input.role !== undefined && input.role !== ctx.user.role);
  if (id === ctx.user.id && changesOwnAccess) {
    throw new ApiError(httpStatus.BAD_REQUEST, "You cannot change your own role or deactivate yourself");
  }

  return ctx.db.user.update({ where: { id }, data: input, select: publicUserSelect });
};

export const userServices = { listUsers, createUser, updateUser };
