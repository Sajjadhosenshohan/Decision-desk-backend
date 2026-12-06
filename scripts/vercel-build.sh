#!/bin/sh
# Runs on every Vercel build: generate the Prisma client, apply migrations, optionally seed.
set -e

npx prisma generate

# Migrations need a direct (non-pooled) connection. The Neon integration provides DATABASE_URL_UNPOOLED.
# This only changes the variable for the build, the running API keeps using the pooled DATABASE_URL.
export DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}"
npx prisma migrate deploy

# Set RUN_SEED=true for one deployment to load plans, features, the Super Admin and demo tenants.
# The seed only creates what is missing, so running it again is safe.
if [ "$RUN_SEED" = "true" ]; then
  npx tsx prisma/seed.ts
fi
