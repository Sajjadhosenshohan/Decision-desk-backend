import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env"), quiet: true });

const required = ["DATABASE_URL", "JWT_SECRET"] as const;
const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
}

const jwtSecret = process.env.JWT_SECRET as string;
if (jwtSecret.length < 32) {
  throw new Error("JWT_SECRET must be at least 32 characters long");
}

const toNumber = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && value !== undefined && value !== "" ? parsed : fallback;
};

// The only place that reads process.env
export default {
  env: process.env.NODE_ENV || "development",
  port: toNumber(process.env.PORT, 5000),
  // How many reverse proxies sit in front of the app (0 = none). Needed for correct client IPs in rate limiting.
  trust_proxy: toNumber(process.env.TRUST_PROXY, 0),
  database_url: process.env.DATABASE_URL as string,
  bcrypt_salt_rounds: toNumber(process.env.BCRYPT_SALT_ROUNDS, 12),
  cors_origins: (process.env.CORS_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  rate_limit: {
    api_window_minutes: toNumber(process.env.API_RATE_WINDOW_MINUTES, 1),
    api_max_requests: toNumber(process.env.API_RATE_MAX_REQUESTS, 300),
    auth_window_minutes: toNumber(process.env.AUTH_RATE_WINDOW_MINUTES, 15),
    auth_max_requests: toNumber(process.env.AUTH_RATE_MAX_REQUESTS, 30),
  },
  jwt: {
    secret: jwtSecret,
    expires_in: process.env.JWT_EXPIRES_IN || "1d",
  },
};
