import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // The tests share one seeded database and some of them change a plan or suspend a tenant
    fileParallelism: false,
    testTimeout: 20000,
  },
});
