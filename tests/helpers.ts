import request from "supertest";
import app from "../src/app";

export const api = request(app);
export const BASE = "/api/v1";

// Demo accounts created by "npm run db:seed". All demo users share DEMO_PASSWORD.
export const DEMO_PASSWORD = process.env.DEMO_PASSWORD as string;
export const SUPER_ADMIN = {
  email: process.env.SUPER_ADMIN_EMAIL as string,
  password: process.env.SUPER_ADMIN_PASSWORD as string,
};

export const login = async (email: string, password: string = DEMO_PASSWORD) => {
  const res = await api.post(`${BASE}/auth/login`).send({ email, password });
  if (res.status !== 200) throw new Error(`Login failed for ${email}: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.result.token as string;
};

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const newDecision = (title: string) => ({
  title,
  context: "Created by an automated test",
  outcome: "Safe to delete",
});
