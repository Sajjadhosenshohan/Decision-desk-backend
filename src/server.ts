import { Server } from "http";
import app from "./app";
import config from "./config";
import prisma from "./lib/prisma";

async function main() {
  await prisma.$connect();

  const server: Server = app.listen(config.port, () => {
    console.log(`DecisionDesk API running on port ${config.port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`${signal} received, shutting down`);
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (error) => {
    console.error(error);
    server.close(() => process.exit(1));
  });
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
