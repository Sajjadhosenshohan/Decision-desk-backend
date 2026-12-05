import bcrypt from "bcryptjs";
import { Request } from "express";
import httpStatus from "http-status";
import config from "../../../config";
import ApiError from "../../../errors/ApiErrors";
import prisma from "../../../lib/prisma";
import { jwtHelpers } from "../../../shared/jwtHelpers";
import { password } from "../../../shared/password";
import { LoginInput } from "./auth.validation";

// Compared when the email is unknown, so "no such user" and "wrong password" take the same time
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", config.bcrypt_salt_rounds);

const login = async (input: LoginInput) => {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      passwordHash: true,
      isActive: true,
      tenant: { select: { isActive: true } },
    },
  });

  const passwordOk = await password.verify(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordOk || !user.isActive) {
    throw new ApiError(httpStatus.UNAUTHORIZED, "Incorrect email or password");
  }
  if (user.tenant && !user.tenant.isActive) {
    throw new ApiError(httpStatus.FORBIDDEN, "This workspace is suspended", "TENANT_SUSPENDED");
  }

  const token = jwtHelpers.generateToken({ id: user.id }, config.jwt.secret, config.jwt.expires_in);
  return { token };
};

// Profile for the signed-in user, with the workspace and the features its plan includes.
// The frontend builds its navigation from this.
const getMe = (req: Request) => ({
  user: {
    id: req.user.id,
    name: req.user.name,
    email: req.user.email,
    role: req.user.role,
  },
  tenant: req.tenant
    ? { id: req.tenant.id, name: req.tenant.name, slug: req.tenant.slug, plan: req.tenant.planName }
    : null,
  features: req.tenant?.features ?? [],
});

export const authServices = { login, getMe };
